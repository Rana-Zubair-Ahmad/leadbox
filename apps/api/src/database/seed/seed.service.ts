import { Injectable, Logger, OnModuleInit } from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { Model } from "mongoose";
import * as bcrypt from "bcrypt";
import {
  ActivityType,
  DealStatus,
  DEFAULT_ORG_ROLES,
  DEFAULT_PIPELINE_STAGES,
  LeadSource,
  LeadStatus,
  Priority,
  SubscriptionStatus,
  SYSTEM_PERMISSIONS,
  SYSTEM_ROLE_SLUGS,
  TemplateType,
  UserStatus,
} from "@leadbox/shared";
import { Organization } from "../schemas/organization.schema";
import { Permission } from "../schemas/permission.schema";
import { Role } from "../schemas/role.schema";
import { User } from "../schemas/user.schema";
import { Pipeline } from "../schemas/pipeline.schema";
import { Stage } from "../schemas/stage.schema";
import { Lead } from "../schemas/lead.schema";
import { Customer } from "../schemas/customer.schema";
import { Contact } from "../schemas/contact.schema";
import { Deal } from "../schemas/deal.schema";
import { Template } from "../schemas/template.schema";
import { Settings } from "../schemas/settings.schema";
import { Subscription } from "../schemas/subscription.schema";
import { Team } from "../schemas/team.schema";
import { TeamMember } from "../schemas/team-member.schema";
import { Activity } from "../schemas/activity.schema";

/**
 * Seeds development data when SEED_DATABASE=true.
 * Creates global permissions, a demo organization, default pipeline, and sample CRM data.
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
    @InjectModel(Customer.name) private readonly customerModel: Model<Customer>,
    @InjectModel(Contact.name) private readonly contactModel: Model<Contact>,
    @InjectModel(Deal.name) private readonly dealModel: Model<Deal>,
    @InjectModel(Template.name) private readonly templateModel: Model<Template>,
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
      await this.ensureAnalyticsSampleData(existing._id);
      await this.ensureSampleTemplates(existing._id);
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

    await this.seedAnalyticsSampleData(
      String(org._id),
      String(user._id),
      String(pipeline._id),
      stages,
    );
    await this.ensureSampleTemplates(org._id);

    this.logger.log(
      `Seeded demo org "${org.name}" — login with admin@demo-company.com / Password123!`,
    );
  }

  private async ensureSampleTemplates(organizationId: unknown) {
    const count = await this.templateModel.countDocuments({
      organizationId,
      deletedAt: null,
    });
    if (count > 0) return;

    await this.templateModel.insertMany([
      {
        organizationId,
        name: "WhatsApp Greeting",
        type: TemplateType.WHATSAPP,
        body: "Hi {{name}}, thanks for messaging us! How can we help today?",
        variables: ["name"],
        isApproved: true,
        language: "en",
      },
      {
        organizationId,
        name: "Follow-up Email",
        type: TemplateType.EMAIL,
        subject: "Following up — {{company}}",
        body: "Hi {{name}},\n\nJust checking in on our conversation. Happy to answer any questions.\n\nBest regards",
        variables: ["name", "company"],
        isApproved: true,
        language: "en",
      },
    ]);
  }

  /** Backfill funnel sample data for existing demo orgs that only have the original lead. */
  private async ensureAnalyticsSampleData(organizationId: unknown) {
    const leadCount = await this.leadModel.countDocuments({
      organizationId,
      deletedAt: null,
    });
    if (leadCount > 1) return;

    const user = await this.userModel.findOne({
      organizationId,
      email: "admin@demo-company.com",
    });
    const pipeline = await this.pipelineModel.findOne({
      organizationId,
      isDefault: true,
      deletedAt: null,
    });
    if (!user || !pipeline) return;

    const stages = await this.stageModel
      .find({ organizationId, pipelineId: pipeline._id, deletedAt: null })
      .sort({ order: 1 });
    if (stages.length === 0) return;

    await this.seedAnalyticsSampleData(
      String(organizationId),
      String(user._id),
      String(pipeline._id),
      stages,
    );
    this.logger.log("Seeded analytics sample leads, customers, and deals for demo org");
  }

  private async seedAnalyticsSampleData(
    organizationId: string,
    userId: string,
    pipelineId: string,
    stages: Array<{ _id: unknown; name: string; probability: number }>,
  ) {
    const byName = (name: string) => stages.find((s) => s.name === name)!;
    const daysAgo = (n: number) => new Date(Date.now() - n * 24 * 60 * 60 * 1000);

    const samples: Array<{
      firstName: string;
      lastName: string;
      email: string;
      phone: string;
      company: string;
      source: LeadSource;
      status: LeadStatus;
      stage: string;
      value: number;
      createdDaysAgo: number;
      convert?: boolean;
      createDeal?: "open" | "won" | "lost";
      lostReason?: string;
    }> = [
      {
        firstName: "Ahmed",
        lastName: "Khan",
        email: "ahmed@example.com",
        phone: "+923001234567",
        company: "Khan Traders",
        source: LeadSource.WHATSAPP,
        status: LeadStatus.NEW,
        stage: "New",
        value: 50000,
        createdDaysAgo: 2,
      },
      {
        firstName: "Sara",
        lastName: "Ali",
        email: "sara@example.com",
        phone: "+923008765432",
        company: "Ali Soft",
        source: LeadSource.WEBSITE,
        status: LeadStatus.CONTACTED,
        stage: "Contacted",
        value: 25000,
        createdDaysAgo: 5,
      },
      {
        firstName: "Omar",
        lastName: "Raza",
        email: "omar@example.com",
        phone: "+923007001122",
        company: "Raza Logistics",
        source: LeadSource.REFERRAL,
        status: LeadStatus.QUALIFIED,
        stage: "Qualified",
        value: 80000,
        createdDaysAgo: 8,
      },
      {
        firstName: "Fatima",
        lastName: "Noor",
        email: "fatima@example.com",
        phone: "+923009998877",
        company: "Noor Retail",
        source: LeadSource.FACEBOOK,
        status: LeadStatus.PROPOSAL,
        stage: "Proposal",
        value: 120000,
        createdDaysAgo: 12,
        createDeal: "open",
      },
      {
        firstName: "Bilal",
        lastName: "Hassan",
        email: "bilal@example.com",
        phone: "+923004445566",
        company: "Hassan Group",
        source: LeadSource.WHATSAPP,
        status: LeadStatus.WON,
        stage: "Won",
        value: 95000,
        createdDaysAgo: 20,
        convert: true,
        createDeal: "won",
      },
      {
        firstName: "Ayesha",
        lastName: "Malik",
        email: "ayesha@example.com",
        phone: "+923001112233",
        company: "Malik Foods",
        source: LeadSource.INSTAGRAM,
        status: LeadStatus.LOST,
        stage: "Lost",
        value: 40000,
        createdDaysAgo: 18,
        convert: true,
        createDeal: "lost",
        lostReason: "Budget",
      },
      {
        firstName: "Hassan",
        lastName: "Iqbal",
        email: "hassan@example.com",
        phone: "+923006667788",
        company: "Iqbal Tech",
        source: LeadSource.WEBSITE,
        status: LeadStatus.LOST,
        stage: "Lost",
        value: 30000,
        createdDaysAgo: 15,
        convert: true,
        createDeal: "lost",
        lostReason: "Chose competitor",
      },
    ];

    const existingAhmed = await this.leadModel.findOne({
      organizationId,
      email: "ahmed@example.com",
      deletedAt: null,
    });

    for (const sample of samples) {
      if (sample.email === "ahmed@example.com" && existingAhmed) {
        continue;
      }

      const stage = byName(sample.stage);
      const createdAt = daysAgo(sample.createdDaysAgo);
      const lead = await this.leadModel.create({
        organizationId,
        firstName: sample.firstName,
        lastName: sample.lastName,
        email: sample.email,
        phone: sample.phone,
        company: sample.company,
        source: sample.source,
        status: sample.status,
        priority: Priority.MEDIUM,
        pipelineId,
        stageId: stage._id,
        assignedTo: userId,
        score: 60,
        value: sample.value,
        currency: "PKR",
        createdAt,
        updatedAt: createdAt,
      });

      await this.activityModel.create({
        organizationId,
        type: ActivityType.LEAD_CREATED,
        actorId: userId,
        leadId: lead._id,
        metadata: { source: sample.source },
        createdAt,
      });

      let customerId: string | undefined;
      if (sample.convert) {
        const convertedAt = daysAgo(Math.max(sample.createdDaysAgo - 5, 1));
        const customer = await this.customerModel.create({
          organizationId,
          name: sample.company,
          email: sample.email,
          phone: sample.phone,
          assignedTo: userId,
          leadId: lead._id,
          lifetimeValue: sample.createDeal === "won" ? sample.value : 0,
          currency: "PKR",
          createdAt: convertedAt,
        });
        customerId = String(customer._id);

        await this.contactModel.create({
          organizationId,
          customerId: customer._id,
          firstName: sample.firstName,
          lastName: sample.lastName,
          email: sample.email,
          phone: sample.phone,
          isPrimary: true,
        });

        await this.leadModel.updateOne(
          { _id: lead._id },
          {
            $set: {
              convertedCustomerId: customer._id,
              convertedAt,
              status: sample.status,
            },
          },
        );

        await this.activityModel.create({
          organizationId,
          type: ActivityType.LEAD_CONVERTED,
          actorId: userId,
          leadId: lead._id,
          customerId: customer._id,
          metadata: {},
          createdAt: convertedAt,
        });
      }

      if (sample.createDeal) {
        let customer = customerId;
        if (!customer) {
          const convertedAt = daysAgo(Math.max(sample.createdDaysAgo - 3, 1));
          const created = await this.customerModel.create({
            organizationId,
            name: sample.company,
            email: sample.email,
            phone: sample.phone,
            assignedTo: userId,
            leadId: lead._id,
            lifetimeValue: 0,
            currency: "PKR",
          });
          customer = String(created._id);

          await this.contactModel.create({
            organizationId,
            customerId: created._id,
            firstName: sample.firstName,
            lastName: sample.lastName,
            email: sample.email,
            phone: sample.phone,
            isPrimary: true,
          });

          await this.leadModel.updateOne(
            { _id: lead._id },
            {
              $set: {
                convertedCustomerId: created._id,
                convertedAt,
              },
            },
          );
        }

        const dealStage =
          sample.createDeal === "won"
            ? byName("Won")
            : sample.createDeal === "lost"
              ? byName("Lost")
              : byName("Proposal");
        const closedAt =
          sample.createDeal !== "open"
            ? daysAgo(Math.max(sample.createdDaysAgo - 7, 0))
            : undefined;

        const deal = await this.dealModel.create({
          organizationId,
          customerId: customer,
          leadId: lead._id,
          pipelineId,
          stageId: dealStage._id,
          title: `${sample.company} deal`,
          value: sample.value,
          currency: "PKR",
          status:
            sample.createDeal === "won"
              ? DealStatus.WON
              : sample.createDeal === "lost"
                ? DealStatus.LOST
                : DealStatus.OPEN,
          probability: dealStage.probability,
          assignedTo: userId,
          closedAt,
          lostReason: sample.lostReason,
          createdAt: daysAgo(Math.max(sample.createdDaysAgo - 4, 1)),
        });

        await this.leadModel.updateOne(
          { _id: lead._id },
          { $set: { convertedDealId: deal._id } },
        );

        await this.activityModel.create({
          organizationId,
          type:
            sample.createDeal === "won"
              ? ActivityType.DEAL_WON
              : sample.createDeal === "lost"
                ? ActivityType.DEAL_LOST
                : ActivityType.DEAL_CREATED,
          actorId: userId,
          leadId: lead._id,
          dealId: deal._id,
          customerId: customer,
          metadata: sample.lostReason ? { lostReason: sample.lostReason } : {},
        });
      }
    }
  }

  private async ensureDemoCredentials(organizationId: unknown) {
    for (const template of DEFAULT_ORG_ROLES) {
      await this.roleModel.findOneAndUpdate(
        { organizationId, slug: template.slug },
        {
          $set: {
            permissionKeys: [...template.permissionKeys],
          },
          $setOnInsert: {
            organizationId,
            name: template.name,
            slug: template.slug,
            description: template.description,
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
