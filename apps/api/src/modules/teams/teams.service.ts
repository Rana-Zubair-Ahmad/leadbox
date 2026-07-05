import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { Model } from "mongoose";
import { TeamMemberSummary, TeamSummary } from "@leadbox/shared";
import { Team, TeamDocument } from "../../database/schemas/team.schema";
import { TeamMember } from "../../database/schemas/team-member.schema";
import { User } from "../../database/schemas/user.schema";
import { TenantScopedRepository } from "../../common/tenant/tenant-scoped.repository";
import { AddTeamMemberDto, CreateTeamDto, UpdateTeamDto } from "./dto/team.dto";

@Injectable()
export class TeamsService {
  constructor(
    @InjectModel(Team.name) private readonly teamModel: Model<Team>,
    @InjectModel(TeamMember.name) private readonly teamMemberModel: Model<TeamMember>,
    @InjectModel(User.name) private readonly userModel: Model<User>,
  ) {}

  async list(organizationId: string): Promise<TeamSummary[]> {
    const repo = new TenantScopedRepository(this.teamModel, organizationId);
    const teams = await repo.find().sort({ name: 1 }).lean<TeamDocument[]>();

    const summaries = await Promise.all(
      teams.map(async (team) => {
        const memberCount = await this.teamMemberModel.countDocuments({
          organizationId,
          teamId: team._id,
        });
        return toTeamSummary(team, memberCount);
      }),
    );

    return summaries;
  }

  async getById(organizationId: string, teamId: string): Promise<TeamSummary> {
    const repo = new TenantScopedRepository(this.teamModel, organizationId);
    const team = await repo.findById(teamId).lean<TeamDocument>();
    if (!team) throw new NotFoundException("Team not found");

    const memberCount = await this.teamMemberModel.countDocuments({
      organizationId,
      teamId: team._id,
    });

    return toTeamSummary(team, memberCount);
  }

  async create(organizationId: string, dto: CreateTeamDto): Promise<TeamSummary> {
    if (dto.leaderId) {
      await this.assertUserInOrg(organizationId, dto.leaderId);
    }

    const repo = new TenantScopedRepository(this.teamModel, organizationId);
    const team = await repo.create({
      name: dto.name.trim(),
      description: dto.description?.trim(),
      leaderId: dto.leaderId,
    });

    return toTeamSummary(team as TeamDocument, 0);
  }

  async update(
    organizationId: string,
    teamId: string,
    dto: UpdateTeamDto,
  ): Promise<TeamSummary> {
    const repo = new TenantScopedRepository(this.teamModel, organizationId);
    const team = await repo.findById(teamId);
    if (!team) throw new NotFoundException("Team not found");

    if (dto.leaderId) {
      await this.assertUserInOrg(organizationId, dto.leaderId);
      team.leaderId = dto.leaderId;
    }
    if (dto.name) team.name = dto.name.trim();
    if (dto.description !== undefined) team.description = dto.description?.trim();

    await team.save();

    const memberCount = await this.teamMemberModel.countDocuments({
      organizationId,
      teamId: team._id,
    });

    return toTeamSummary(team, memberCount);
  }

  async remove(organizationId: string, teamId: string): Promise<void> {
    const repo = new TenantScopedRepository(this.teamModel, organizationId);
    const team = await repo.findById(teamId);
    if (!team) throw new NotFoundException("Team not found");

    await this.teamMemberModel.deleteMany({ organizationId, teamId: team._id });
    await this.userModel.updateMany(
      { organizationId, teamIds: team._id },
      { $pull: { teamIds: team._id } },
    );

    await this.teamModel.updateOne(
      { _id: team._id, organizationId },
      { deletedAt: new Date() },
    );
  }

  async listMembers(organizationId: string, teamId: string): Promise<TeamMemberSummary[]> {
    await this.getById(organizationId, teamId);

    const memberships = await this.teamMemberModel
      .find({ organizationId, teamId })
      .sort({ createdAt: 1 })
      .lean();

    const userIds = memberships.map((m) => m.userId);
    const users = await this.userModel
      .find({ _id: { $in: userIds }, organizationId })
      .lean();

    const userMap = new Map(users.map((u) => [u._id.toString(), u]));

    return memberships
      .map((membership) => {
        const user = userMap.get(membership.userId.toString());
        if (!user) return null;
        return {
          userId: user._id.toString(),
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          roleId: user.roleId.toString(),
          joinedAt:
            (membership as { createdAt?: Date }).createdAt?.toISOString() ??
            new Date().toISOString(),
        };
      })
      .filter((m): m is TeamMemberSummary => m !== null);
  }

  async addMember(
    organizationId: string,
    teamId: string,
    dto: AddTeamMemberDto,
  ): Promise<TeamMemberSummary> {
    await this.getById(organizationId, teamId);
    const user = await this.assertUserInOrg(organizationId, dto.userId);

    const existing = await this.teamMemberModel.findOne({
      organizationId,
      teamId,
      userId: dto.userId,
    });
    if (existing) {
      throw new BadRequestException("User is already a member of this team");
    }

    const membership = await this.teamMemberModel.create({
      organizationId,
      teamId,
      userId: dto.userId,
    });

    if (!user.teamIds.some((id: { toString(): string }) => id.toString() === teamId)) {
      user.teamIds.push(teamId);
      await user.save();
    }

    return {
      userId: user._id.toString(),
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      roleId: user.roleId.toString(),
      joinedAt:
        (membership as { createdAt?: Date }).createdAt?.toISOString() ??
        new Date().toISOString(),
    };
  }

  async removeMember(organizationId: string, teamId: string, userId: string): Promise<void> {
    await this.getById(organizationId, teamId);

    const result = await this.teamMemberModel.deleteOne({
      organizationId,
      teamId,
      userId,
    });

    if (result.deletedCount === 0) {
      throw new NotFoundException("Team member not found");
    }

    await this.userModel.updateOne(
      { _id: userId, organizationId },
      { $pull: { teamIds: teamId } },
    );
  }

  private async assertUserInOrg(organizationId: string, userId: string) {
    const user = await this.userModel.findOne({ _id: userId, organizationId });
    if (!user) throw new NotFoundException("User not found in organization");
    return user;
  }
}

function toTeamSummary(team: TeamDocument, memberCount: number): TeamSummary {
  return {
    id: team._id.toString(),
    name: team.name,
    description: team.description,
    leaderId: team.leaderId?.toString(),
    memberCount,
    createdAt:
      (team as { createdAt?: Date }).createdAt?.toISOString() ?? new Date().toISOString(),
  };
}
