import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { Model } from "mongoose";
import { UserStatus, UserSummary } from "@leadbox/shared";
import { Role } from "../../database/schemas/role.schema";
import { Organization } from "../../database/schemas/organization.schema";
import { Subscription } from "../../database/schemas/subscription.schema";
import { User, UserDocument } from "../../database/schemas/user.schema";
import { TenantScopedRepository } from "../../common/tenant/tenant-scoped.repository";
import { EmailService } from "../auth/services/email.service";
import { TokenService } from "../auth/services/token.service";
import { InviteUserDto, UpdateUserDto } from "./dto/user.dto";

@Injectable()
export class UsersService {
  constructor(
    @InjectModel(User.name) private readonly userModel: Model<User>,
    @InjectModel(Role.name) private readonly roleModel: Model<Role>,
    @InjectModel(Organization.name) private readonly orgModel: Model<Organization>,
    @InjectModel(Subscription.name) private readonly subscriptionModel: Model<Subscription>,
    private readonly tokenService: TokenService,
    private readonly emailService: EmailService,
  ) {}

  async list(organizationId: string): Promise<UserSummary[]> {
    const repo = new TenantScopedRepository(this.userModel, organizationId);
    const users = await repo.find().sort({ createdAt: -1 }).lean<UserDocument[]>();
    const roles = await this.roleModel.find({ organizationId }).lean();
    const roleMap = new Map(roles.map((r) => [r._id.toString(), r.name]));

    return users.map((user) => toUserSummary(user, roleMap.get(user.roleId.toString())));
  }

  async getById(organizationId: string, userId: string): Promise<UserSummary> {
    const repo = new TenantScopedRepository(this.userModel, organizationId);
    const user = await repo.findById(userId).lean<UserDocument>();
    if (!user) throw new NotFoundException("User not found");

    const role = await this.roleModel.findById(user.roleId).lean();
    return toUserSummary(user, role?.name);
  }

  async update(
    organizationId: string,
    userId: string,
    dto: UpdateUserDto,
    actorId: string,
  ): Promise<UserSummary> {
    const repo = new TenantScopedRepository(this.userModel, organizationId);
    const user = await repo.findById(userId);
    if (!user) throw new NotFoundException("User not found");

    if (userId === actorId && dto.status && dto.status !== UserStatus.ACTIVE) {
      throw new BadRequestException("You cannot deactivate your own account");
    }

    if (dto.roleId) {
      const role = await this.roleModel.findOne({ _id: dto.roleId, organizationId });
      if (!role) throw new NotFoundException("Role not found");
      user.roleId = dto.roleId;
    }

    if (dto.firstName) user.firstName = dto.firstName.trim();
    if (dto.lastName !== undefined) user.lastName = dto.lastName.trim();
    if (dto.status) user.status = dto.status;

    await user.save();

    const role = await this.roleModel.findById(user.roleId).lean();
    return toUserSummary(user, role?.name);
  }

  async deactivate(organizationId: string, userId: string, actorId: string): Promise<void> {
    if (userId === actorId) {
      throw new BadRequestException("You cannot deactivate your own account");
    }

    const repo = new TenantScopedRepository(this.userModel, organizationId);
    const user = await repo.findById(userId);
    if (!user) throw new NotFoundException("User not found");

    user.status = UserStatus.DEACTIVATED;
    await this.userModel.updateOne(
      { _id: user._id, organizationId },
      { status: UserStatus.DEACTIVATED, deletedAt: new Date() },
    );
  }

  async invite(
    organizationId: string,
    dto: InviteUserDto,
    inviterEmail: string,
  ): Promise<{ user: UserSummary; message: string }> {
    const email = dto.email.toLowerCase().trim();

    const org = await this.orgModel.findById(organizationId);
    if (!org) throw new NotFoundException("Organization not found");

    const existing = await this.userModel.findOne({ organizationId, email });
    if (existing) {
      throw new ConflictException("A user with this email already exists in the organization");
    }

    await this.assertSeatAvailable(organizationId);

    const role = await this.roleModel.findOne({ _id: dto.roleId, organizationId });
    if (!role) throw new NotFoundException("Role not found");

    const user = await this.userModel.create({
      organizationId,
      email,
      firstName: dto.firstName.trim(),
      lastName: dto.lastName.trim(),
      roleId: role._id,
      status: UserStatus.INVITED,
      teamIds: [],
    });

    const token = await this.tokenService.createInvitationToken(
      user._id.toString(),
      organizationId,
      email,
    );

    const inviteUrl = `${process.env.WEB_URL ?? "http://localhost:3000"}/accept-invite?token=${token}`;
    this.emailService.sendInvitationEmail(email, inviteUrl, org.name, inviterEmail);

    return {
      user: toUserSummary(user, role.name),
      message: `Invitation sent to ${email}`,
    };
  }

  private async assertSeatAvailable(organizationId: string) {
    const subscription = await this.subscriptionModel.findOne({ organizationId });
    const seats = subscription?.seats ?? 5;

    const usedSeats = await this.userModel.countDocuments({
      organizationId,
      status: { $in: [UserStatus.ACTIVE, UserStatus.INVITED] },
      deletedAt: null,
    });

    if (usedSeats >= seats) {
      throw new BadRequestException(
        `Seat limit reached (${seats}). Upgrade your plan or deactivate a user.`,
      );
    }
  }
}

function toUserSummary(user: UserDocument, roleName?: string): UserSummary {
  return {
    id: user._id.toString(),
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    roleId: user.roleId.toString(),
    roleName,
    status: user.status,
    teamIds: user.teamIds.map((id: { toString(): string }) => id.toString()),
    lastLoginAt: user.lastLoginAt?.toISOString(),
    createdAt:
      (user as { createdAt?: Date }).createdAt?.toISOString() ?? new Date().toISOString(),
  };
}
