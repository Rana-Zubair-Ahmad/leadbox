import { Injectable, Logger, OnModuleInit } from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { Model } from "mongoose";
import * as bcrypt from "bcrypt";
import {
  ActivityType,
  DEFAULT_ORG_ROLES,
  DEFAULT_PIPELINE_STAGES,
  LeadSource,
  LeadStatus,
  Priority,
  SubscriptionStatus,
  SYSTEM_PERMISSIONS,
  SYSTEM_ROLE_SLUGS,
  UserStatus,
} from "@leadbox/shared";
import { Organization } from "../schemas/organization.schema";
import { Permission } from "../schemas/permission.schema";
import { Role } from "../schemas/role.schema";
import { User } from "../schemas/user.schema";
import { Pipeline } from "../schemas/pipeline.schema";
import { Stage } from "../schemas/stage.schema";
import { Lead } from "../schemas/lead.schema";
import { Settings } from "../schemas/settings.schema";
import { Subscription } from "../schemas/subscription.schema";
import { Team } from "../schemas/team.schema";
import { TeamMember } from "../schemas/team-member.schema";
import { Activity } from "../schemas/activity.schema";

/**
 * Seeds development data when SEED_DATABASE=true.
 * Creates global permissions, a demo organization, default pipeline, and sample lead.
 */
@Injectable()
export class SeedService implements OnModuleInit {
  private readonly logger = new Logger(SeedService.name);

  constructor(
    @InjectModel(Organization.name) private readonly orgModel: Model<Organization>,
    @InjectModel(Permission.name) private readonly permissionModel: Model<Permission>,
    @InjectModel(Role.name) private readonly roleModel: Model<Role>,
    @InjectModel(User.name) private readonly userModel: Model<User>,
    @InjectModel(Pipeline.name) private readonly pipelineModel: Model<Pipeline>,
    @InjectModel(Stage.name) private readonly stageModel: Model<Stage>,
    @InjectModel(Lead.name) private readonly leadModel: Model<Lead>,
    @InjectModel(Settings.name) private readonly settingsModel: Model<Settings>,
    @InjectModel(Subscription.name) private readonly subscriptionModel: Model<Subscription>,
    @InjectModel(Team.name) private readonly teamModel: Model<Team>,
    @InjectModel(TeamMember.name) private readonly teamMemberModel: Model<TeamMember>,
    @InjectModel(Activity.name) private readonly activityModel: Model<Activity>,
  ) {}

  async onModuleInit() {
    if (process.env.SEED_DATABASE !== "true") return;
    await this.seed();
  }

  async seed() {
    this.logger.log("Seeding database…");

    await this.seedPermissions();

    const existing = await this.orgModel.findOne({ slug: "demo-company" });
    if (existing) {
      await this.ensureDemoCredentials(existing._id);
      this.logger.log("Demo organization already exists — ensured demo login credentials");
      return;
    }

    const org = await this.orgModel.create({
      name: "Demo Company",
      slug: "demo-company",
      email: "hello@demo-company.com",
      timezone: "Asia/Karachi",
      locale: "en",
    });

    for (const template of DEFAULT_ORG_ROLES) {
      await this.roleModel.findOneAndUpdate(
        { organizationId: org._id, slug: template.slug },
        {
          $setOnInsert: {
            organizationId: org._id,
            name: template.name,
            slug: template.slug,
            description: template.description,
            permissionKeys: [...template.permissionKeys],
            isSystem: template.isSystem,
          },
        },
        { upsert: true },
      );
    }

    const role = await this.roleModel.findOne({
      organizationId: org._id,
      slug: SYSTEM_ROLE_SLUGS.ADMIN,
    });
    if (!role) {
      throw new Error("Failed to seed admin role");
    }

    const passwordHash = await bcrypt.hash("Password123!", 12);

    const user = await this.userModel.create({
      organizationId: org._id,
      email: "admin@demo-company.com",
      passwordHash,
      firstName: "Demo",
      lastName: "Admin",
      roleId: role._id,
      status: UserStatus.ACTIVE,
      emailVerifiedAt: new Date(),
    });

    const pipeline = await this.pipelineModel.create({
      organizationId: org._id,
      name: "Sales Pipeline",
      isDefault: true,
      order: 0,
    });

    const stages = await this.stageModel.insertMany(
      DEFAULT_PIPELINE_STAGES.map((stage) => ({
        organizationId: org._id,
        pipelineId: pipeline._id,
        ...stage,
      })),
    );

    const newStage = stages.find((s) => s.name === "New")!;

    await this.settingsModel.create({
      organizationId: org._id,
      leadDefaults: {
        pipelineId: pipeline._id,
        stageId: newStage._id,
        assignTo: user._id,
        source: LeadSource.WHATSAPP,
      },
    });

    await this.subscriptionModel.create({
      organizationId: org._id,
      planId: "trial",
      planName: "Free Trial",
      status: SubscriptionStatus.TRIALING,
      seats: 5,
      trialEndsAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
      currentPeriodStart: new Date(),
      currentPeriodEnd: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
    });

    const lead = await this.leadModel.create({
      organizationId: org._id,
      firstName: "Ahmed",
      lastName: "Khan",
      email: "ahmed@example.com",
      phone: "+923001234567",
      company: "Khan Traders",
      source: LeadSource.WHATSAPP,
      status: LeadStatus.NEW,
      priority: Priority.HIGH,
      pipelineId: pipeline._id,
      stageId: newStage._id,
      assignedTo: user._id,
      score: 75,
      value: 50000,
      currency: "PKR",
      tags: [{ name: "hot-lead", color: "#ef4444" }],
    });

    await this.activityModel.create({
      organizationId: org._id,
      type: ActivityType.LEAD_CREATED,
      actorId: user._id,
      leadId: lead._id,
      metadata: { source: LeadSource.WHATSAPP },
    });

    const salesTeam = await this.teamModel.create({
      organizationId: org._id,
      name: "Sales",
      description: "Default sales team",
      leaderId: user._id,
    });

    await this.teamMemberModel.create({
      organizationId: org._id,
      teamId: salesTeam._id,
      userId: user._id,
    });

    await this.userModel.updateOne(
      { _id: user._id },
      { $addToSet: { teamIds: salesTeam._id } },
    );

    this.logger.log(
      `Seeded demo org "${org.name}" — login with admin@demo-company.com / Password123!`,
    );
  }

  private async ensureDemoCredentials(organizationId: unknown) {
    for (const template of DEFAULT_ORG_ROLES) {
      await this.roleModel.findOneAndUpdate(
        { organizationId, slug: template.slug },
        {
          $setOnInsert: {
            organizationId,
            name: template.name,
            slug: template.slug,
            description: template.description,
            permissionKeys: [...template.permissionKeys],
            isSystem: template.isSystem,
          },
        },
        { upsert: true },
      );
    }

    const role = await this.roleModel.findOne({
      organizationId,
      slug: SYSTEM_ROLE_SLUGS.ADMIN,
    });
    if (!role) {
      throw new Error("Failed to ensure admin role");
    }

    const passwordHash = await bcrypt.hash("Password123!", 12);
    await this.userModel.findOneAndUpdate(
      { organizationId, email: "admin@demo-company.com" },
      {
        $set: {
          passwordHash,
          firstName: "Demo",
          lastName: "Admin",
          roleId: role._id,
          status: UserStatus.ACTIVE,
          emailVerifiedAt: new Date(),
        },
        $setOnInsert: {
          organizationId,
          email: "admin@demo-company.com",
        },
      },
      { upsert: true },
    );
  }

  private async seedPermissions() {
    for (const key of SYSTEM_PERMISSIONS) {
      const [resource, action] = key.split(":");
      await this.permissionModel.updateOne(
        { key },
        {
          $setOnInsert: {
            key,
            resource,
            action,
            description: `Permission to ${action} ${resource}`,
          },
        },
        { upsert: true },
      );
    }
  }
}
