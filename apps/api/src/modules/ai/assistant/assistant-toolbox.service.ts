import { Injectable, Logger } from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { FilterQuery, Model } from "mongoose";
import { ActivityType, AssistantAction, AssistantToolName, PermissionKey } from "@leadbox/shared";
import { Lead, LeadDocument } from "../../../database/schemas/lead.schema";
import { Stage } from "../../../database/schemas/stage.schema";
import { User } from "../../../database/schemas/user.schema";
import { LeadActivityService } from "../../leads/services/lead-activity.service";
import { TasksService } from "../../tasks/tasks.service";
import {
  isAssistantTool,
  parseFollowUpInput,
  parseSearchInput,
  parseUpdateStatusInput,
  TOOL_PERMISSIONS,
  ToolInputError,
  WRITE_TOOLS,
} from "./assistant-tools";

/** Who is asking. Every query is scoped to this organization; writes are attributed to this user. */
export interface AssistantContext {
  organizationId: string;
  userId: string;
  permissions: PermissionKey[];
  /** Writes still allowed in this chat turn (a guard against runaway loops or injected instructions). */
  writesLeft: number;
}

export interface ToolRunResult {
  /** JSON text sent back to Claude as the tool_result. */
  content: string;
  isError: boolean;
  /** What the UI shows; absent for plain searches. */
  action?: AssistantAction;
  wrote: boolean;
}

/** Runs the assistant's tools against the database, with the caller's tenant and permissions. */
@Injectable()
export class AssistantToolbox {
  private readonly logger = new Logger(AssistantToolbox.name);

  constructor(
    @InjectModel(Lead.name) private readonly leadModel: Model<Lead>,
    @InjectModel(Stage.name) private readonly stageModel: Model<Stage>,
    @InjectModel(User.name) private readonly userModel: Model<User>,
    private readonly tasks: TasksService,
    private readonly leadActivity: LeadActivityService,
  ) {}

  async run(name: string, input: unknown, ctx: AssistantContext): Promise<ToolRunResult> {
    if (!isAssistantTool(name)) return failure(`Unknown tool: ${name}`);
    const tool: AssistantToolName = name;

    const needed = TOOL_PERMISSIONS[tool];
    if (!ctx.permissions.includes(needed)) {
      return failure(`The user's role does not have the ${needed} permission, so this can't be done. Tell the user.`, {
        tool,
        ok: false,
        summary: `Not allowed: needs ${needed}`,
      });
    }
    if (WRITE_TOOLS.has(tool) && ctx.writesLeft <= 0) {
      return failure("Change limit for this message reached. Ask the user to send the remaining changes in a new message.", {
        tool,
        ok: false,
        summary: "Skipped: too many changes in one message",
      });
    }

    try {
      switch (tool) {
        case "search_leads":
          return await this.searchLeads(input, ctx);
        case "update_lead_status":
          return await this.updateLeadStatus(input, ctx);
        case "create_follow_up_task":
          return await this.createFollowUp(input, ctx);
      }
    } catch (err) {
      if (err instanceof ToolInputError) return failure(err.message);
      this.logger.error(`Assistant tool ${tool} failed: ${(err as Error).message}`);
      return failure("The tool failed because of a server error. Tell the user it didn't work.", {
        tool,
        ok: false,
        summary: "Failed: server error",
      });
    }
  }

  private async searchLeads(input: unknown, ctx: AssistantContext): Promise<ToolRunResult> {
    const params = parseSearchInput(input);
    const filter: FilterQuery<Lead> = { organizationId: ctx.organizationId, deletedAt: null };
    if (params.status) filter.status = params.status;
    if (params.intent) filter["intent.label"] = params.intent;
    if (params.assignedToMe) filter.assignedTo = ctx.userId;
    if (params.query) filter.$and = buildQueryClauses(params.query);

    const [leads, total] = await Promise.all([
      this.leadModel
        .find(filter)
        .sort({ "intent.score": -1, createdAt: -1 })
        .limit(params.limit)
        .lean<LeadDocument[]>(),
      this.leadModel.countDocuments(filter),
    ]);

    const stageIds = leads.map((l) => l.stageId).filter(Boolean);
    const userIds = leads.map((l) => l.assignedTo).filter(Boolean);
    const [stages, users] = await Promise.all([
      this.stageModel.find({ _id: { $in: stageIds }, organizationId: ctx.organizationId }).select("name").lean(),
      this.userModel.find({ _id: { $in: userIds }, organizationId: ctx.organizationId }).select("firstName lastName").lean(),
    ]);
    const stageName = new Map(stages.map((s) => [s._id.toString(), s.name]));
    const userName = new Map(users.map((u) => [u._id.toString(), `${u.firstName} ${u.lastName ?? ""}`.trim()]));

    return {
      content: JSON.stringify({
        total,
        showing: leads.length,
        leads: leads.map((lead) => ({
          id: lead._id.toString(),
          name: fullName(lead),
          phone: lead.phone,
          email: lead.email,
          company: lead.company,
          status: lead.status,
          stage: lead.stageId ? stageName.get(lead.stageId.toString()) : undefined,
          intent: lead.intent ? `${lead.intent.label} (${lead.intent.score})` : undefined,
          intentReason: lead.intent?.reason,
          value: lead.value ? `${lead.value} ${lead.currency}` : undefined,
          assignedTo: lead.assignedTo ? userName.get(lead.assignedTo.toString()) : undefined,
          nextFollowUpAt: lead.nextFollowUpAt?.toISOString(),
        })),
      }),
      isError: false,
      wrote: false,
    };
  }

  private async updateLeadStatus(input: unknown, ctx: AssistantContext): Promise<ToolRunResult> {
    const params = parseUpdateStatusInput(input);
    const lead = await this.leadModel.findOne({ _id: params.leadId, organizationId: ctx.organizationId, deletedAt: null });
    if (!lead) return failure("No lead with that id in this workspace. Search for the lead first.");

    const name = fullName(lead);
    const fromStatus = lead.status;
    if (fromStatus === params.status) {
      return {
        content: JSON.stringify({ ok: true, unchanged: true, lead: name, status: fromStatus }),
        isError: false,
        wrote: false,
        action: { tool: "update_lead_status", ok: true, summary: `${name} is already ${fromStatus}`, leadId: params.leadId },
      };
    }

    // Keep the board in step: move the card to the stage named like the status, if this pipeline has one.
    const fromStageId = lead.stageId?.toString();
    let toStage: { _id: unknown; name: string } | null = null;
    if (lead.pipelineId) {
      toStage = await this.stageModel
        .findOne({
          organizationId: ctx.organizationId,
          pipelineId: lead.pipelineId,
          name: { $regex: `^${escapeRegex(params.status)}$`, $options: "i" },
        })
        .select("name")
        .lean();
    }

    lead.status = params.status;
    if (toStage) lead.stageId = String(toStage._id);
    await lead.save();
    ctx.writesLeft -= 1;

    await this.leadActivity.record({
      organizationId: ctx.organizationId,
      type: ActivityType.LEAD_STATUS_CHANGED,
      actorId: ctx.userId,
      leadId: params.leadId,
      metadata: {
        fromStatus,
        toStatus: params.status,
        fromStageId,
        toStageId: toStage ? String(toStage._id) : fromStageId,
        reason: params.reason,
        via: "assistant",
      },
    });

    return {
      content: JSON.stringify({
        ok: true,
        lead: name,
        from: fromStatus,
        to: params.status,
        movedToStage: toStage?.name,
      }),
      isError: false,
      wrote: true,
      action: {
        tool: "update_lead_status",
        ok: true,
        summary: `${name}: ${fromStatus} → ${params.status}`,
        leadId: params.leadId,
      },
    };
  }

  private async createFollowUp(input: unknown, ctx: AssistantContext): Promise<ToolRunResult> {
    const params = parseFollowUpInput(input);
    const lead = await this.leadModel.findOne({ _id: params.leadId, organizationId: ctx.organizationId, deletedAt: null });
    if (!lead) return failure("No lead with that id in this workspace. Search for the lead first.");

    const task = await this.tasks.create(
      ctx.organizationId,
      {
        title: params.title,
        description: params.notes,
        leadId: params.leadId,
        assignedTo: ctx.userId,
        priority: params.priority,
        dueAt: params.dueAt.toISOString(),
      },
      ctx.userId,
    );
    ctx.writesLeft -= 1;

    // The lead's "next follow-up" is the earliest upcoming one.
    const now = Date.now();
    const current = lead.nextFollowUpAt?.getTime();
    if (!current || current < now || params.dueAt.getTime() < current) {
      await this.leadModel.updateOne(
        { _id: lead._id, organizationId: ctx.organizationId },
        { nextFollowUpAt: params.dueAt },
      );
    }

    const name = fullName(lead);
    return {
      content: JSON.stringify({ ok: true, taskId: task.id, lead: name, title: task.title, dueAt: task.dueAt }),
      isError: false,
      wrote: true,
      action: {
        tool: "create_follow_up_task",
        ok: true,
        summary: `Task: ${task.title}`,
        leadId: params.leadId,
        taskId: task.id,
      },
    };
  }
}

function failure(message: string, action?: AssistantAction): ToolRunResult {
  return { content: JSON.stringify({ error: message }), isError: true, wrote: false, action };
}

function fullName(lead: Pick<Lead, "firstName" | "lastName">): string {
  return `${lead.firstName} ${lead.lastName ?? ""}`.trim();
}

function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Every word must match one of name, phone, email or company (partial, case-insensitive).
 * Digit-only words also match phones written with spaces or dashes ("3331112222" finds "+92 333 1112222").
 */
export function buildQueryClauses(query: string): FilterQuery<Lead>[] {
  return query
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 6)
    .map((word) => {
      const pattern = escapeRegex(word);
      const clauses: FilterQuery<Lead>[] = ["firstName", "lastName", "email", "company", "phone"].map((field) => ({
        [field]: { $regex: pattern, $options: "i" },
      }));
      const digits = word.replace(/\D/g, "");
      if (digits.length >= 4 && digits.length === word.replace(/^\+/, "").length) {
        clauses.push({ phone: { $regex: digits.split("").join("\\D*") } });
      }
      return { $or: clauses };
    });
}
