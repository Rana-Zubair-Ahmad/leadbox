import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { Model } from "mongoose";
import {
  ActivityType,
  ExtractedLeadData,
  ExtractLeadPayload,
  guessChatCustomer,
  IntentSource,
  LeadExtractionResult,
  LeadIntent,
  LeadSource,
  parseWhatsAppChat,
} from "@leadbox/shared";
import { Lead, LeadDocument, LeadExtraction, Settings } from "../../database/schemas";
import { CustomField } from "../../database/schemas/common/embedded.schema";
import { LeadsService } from "../leads/leads.service";
import { LeadActivityService } from "../leads/services/lead-activity.service";
import { normalizePhone } from "../whatsapp/utils/phone.util";
import { LEAD_EXTRACTOR } from "./ai.constants";
import { ExtractedFields, KnownLeadDetails, LeadExtractor } from "./extract/extraction.types";
import { ConversationMessage, IntentClassificationError, IntentPrediction } from "./intent/intent.types";
import { RULES_VERSION } from "./intent/rules-intent.classifier";

const MAX_STORED_MESSAGES = 500;
const MAX_STORED_CHARS = 2000;
const PHONE_IN_TEXT = /\+?\d(?:[\s-]?\d){9,13}\b/;
const EMAIL_IN_TEXT = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const PHONE_LABEL = /^\+?[\d\s()-]{7,}$/;
/** Custom fields the extractor owns on a lead; replaced on every run. */
const FIELD_KEYS = { requirement: "ai_requirement", location: "ai_location", timeline: "ai_timeline", budget: "ai_budget" };

/**
 * Lead extractor: paste a WhatsApp chat, get the customer's name, phone, budget,
 * requirement and interest level as JSON, and save it as a lead.
 *
 * Phone and email are read locally with regexes and never sent to the model
 * (the transcript is PII-masked); everything else comes from the LeadExtractor.
 */
@Injectable()
export class LeadExtractionService {
  private readonly logger = new Logger(LeadExtractionService.name);

  constructor(
    @InjectModel(Lead.name) private readonly leadModel: Model<Lead>,
    @InjectModel(LeadExtraction.name) private readonly extractionModel: Model<LeadExtraction>,
    @InjectModel(Settings.name) private readonly settingsModel: Model<Settings>,
    @Inject(LEAD_EXTRACTOR) private readonly extractor: LeadExtractor | null,
    private readonly leads: LeadsService,
    private readonly leadActivity: LeadActivityService,
  ) {}

  async extract(organizationId: string, userId: string, dto: ExtractLeadPayload): Promise<LeadExtractionResult> {
    if (!this.extractor) throw new ServiceUnavailableException("AI features are turned off");

    const chat = parseWhatsAppChat(dto.chat);
    if (chat.messages.length === 0) throw new UnprocessableEntityException("No messages found in the pasted text");

    const names = chat.participants.map((p) => p.name);
    const customerName = dto.customerName?.trim() || guessChatCustomer(chat.participants);
    if (!customerName || !names.includes(customerName)) {
      throw new BadRequestException(`customerName must be one of: ${names.join(", ")}`);
    }

    const messages: ConversationMessage[] = chat.messages.map((m) => ({
      role: m.sender === customerName ? "customer" : "agent",
      text: m.text,
    }));

    let run;
    try {
      run = await this.extractor.extract({ messages, customerLabel: customerName });
    } catch (err) {
      if (err instanceof IntentClassificationError) throw new UnprocessableEntityException(err.message);
      throw err;
    }

    const customerTexts = messages.filter((m) => m.role === "customer").map((m) => m.text);
    const data = this.toData(run.fields, run.prediction, customerName, customerTexts);
    const source = run.model === RULES_VERSION ? IntentSource.RULES : IntentSource.AI;
    const base = {
      data,
      customerName,
      participants: names,
      messageCount: messages.length,
      source,
      model: run.model,
      promptVersion: run.promptVersion,
    };
    this.logger.log(
      `Extracted chat (${messages.length} messages) via ${run.model} in ${run.usage.latencyMs}ms: ${data.intent.label}`,
    );

    if (dto.save === false) return { ...base, id: null, created: false };

    const intent: LeadIntent = {
      label: data.intent.label,
      score: data.intent.score,
      reason: data.intent.reason,
      nextAction: data.intent.nextAction || undefined,
      language: data.intent.language,
      source,
      model: run.model,
      promptVersion: run.promptVersion,
      messageCount: messages.length,
      scoredAt: new Date().toISOString(),
    };
    const { lead, created } = await this.upsertLead(organizationId, data, intent);
    const leadId = lead._id.toString();

    const record = await this.extractionModel.create({
      organizationId,
      leadId,
      createdBy: userId,
      createdLead: created,
      customerName,
      participants: names,
      format: chat.format,
      messages: chat.messages.slice(-MAX_STORED_MESSAGES).map((m) => ({
        role: m.sender === customerName ? "customer" : "agent",
        sender: m.sender,
        text: m.text.slice(0, MAX_STORED_CHARS),
        timestamp: m.timestamp,
      })),
      data,
      source,
      model: run.model,
      promptVersion: run.promptVersion,
      usage: run.usage,
    });

    if (created) {
      await this.leadActivity.record({
        organizationId,
        type: ActivityType.LEAD_CREATED,
        actorId: userId,
        leadId,
        metadata: { source: LeadSource.WHATSAPP, via: "chat_extraction" },
      });
    }
    await this.leadActivity.record({
      organizationId,
      type: ActivityType.LEAD_CHAT_EXTRACTED,
      actorId: userId,
      leadId,
      metadata: {
        extractionId: record._id.toString(),
        label: intent.label,
        score: intent.score,
        budget: data.budget,
        requirement: data.requirement,
        signals: data.intent.signals,
        model: run.model,
        promptVersion: run.promptVersion,
        inputTokens: run.usage.inputTokens,
        outputTokens: run.usage.outputTokens,
        latencyMs: run.usage.latencyMs,
      },
    });

    return {
      ...base,
      id: record._id.toString(),
      created,
      lead: await this.leads.getById(organizationId, leadId),
    };
  }

  /**
   * Reads the customer's details from a live WhatsApp conversation and saves what is new on the
   * lead. Details the chat does not mention stay as they were; nothing is made up. Interest is
   * left to LeadScoringService, which scores every conversation anyway.
   */
  async updateLeadFromConversation(
    organizationId: string,
    leadId: string,
    messages: ConversationMessage[],
  ): Promise<KnownLeadDetails> {
    const lead = await this.leadModel.findOne({ _id: leadId, organizationId }).lean<LeadDocument>();
    if (!lead) throw new NotFoundException("Lead not found");
    const field = (key: string) => lead.customFields?.find((f) => f.key === key)?.value?.toString() || null;
    const placeholderName = /^WhatsApp \d{4}$/.test(lead.firstName);
    const known: KnownLeadDetails = {
      name: placeholderName ? null : [lead.firstName, lead.lastName].filter(Boolean).join(" "),
      requirement: field(FIELD_KEYS.requirement),
      location: field(FIELD_KEYS.location),
      timeline: field(FIELD_KEYS.timeline),
      budget: field(FIELD_KEYS.budget),
    };
    if (!this.extractor) return known;

    const run = await this.extractor.extract({ messages, customerLabel: known.name ?? "Customer" });
    const { fields } = run;
    const next: KnownLeadDetails = {
      name: known.name ?? (fields.name === "Customer" ? null : fields.name),
      requirement: fields.requirement ?? known.requirement,
      location: fields.location ?? known.location,
      timeline: fields.timeline ?? known.timeline,
      budget: fields.budget?.text || known.budget,
    };

    const value = fields.budget?.max ?? fields.budget?.min ?? undefined;
    await this.leadModel.updateOne(
      { _id: leadId, organizationId },
      {
        customFields: this.mergeFields(lead.customFields ?? [], next),
        ...(placeholderName && next.name ? this.splitName(next.name) : {}),
        ...(lead.value === undefined && value !== undefined
          ? { value, ...(fields.budget?.currency ? { currency: fields.budget.currency } : {}) }
          : {}),
      },
    );
    this.logger.log(`Read details for lead ${leadId} via ${run.model} in ${run.usage.latencyMs}ms`);
    return next;
  }

  private toData(
    fields: ExtractedFields,
    prediction: IntentPrediction,
    customerLabel: string,
    customerTexts: string[],
  ): ExtractedLeadData {
    const labelPhone = PHONE_LABEL.test(customerLabel) ? customerLabel : null;
    const textPhone = customerTexts.map((t) => t.match(PHONE_IN_TEXT)?.[0]).find(Boolean) ?? null;
    const phone = labelPhone ?? textPhone;
    return {
      name: fields.name,
      phone: phone ? normalizePhone(phone) : null,
      email: customerTexts.map((t) => t.match(EMAIL_IN_TEXT)?.[0]).find(Boolean)?.toLowerCase() ?? null,
      budget: fields.budget,
      requirement: fields.requirement,
      location: fields.location,
      timeline: fields.timeline,
      intent: {
        label: prediction.label,
        score: prediction.score,
        reason: prediction.reason,
        nextAction: prediction.nextAction,
        language: prediction.language,
        signals: prediction.signals,
      },
    };
  }

  /** Same phone (or email) as an existing lead in this organization → update it; otherwise create one. */
  private async upsertLead(
    organizationId: string,
    data: ExtractedLeadData,
    intent: LeadIntent,
  ): Promise<{ lead: LeadDocument; created: boolean }> {
    const or: Array<Record<string, string>> = [];
    if (data.phone) {
      const digits = data.phone.replace(/\D/g, "");
      or.push({ phone: data.phone }, { phone: `+${digits}` }, { phone: digits });
    }
    if (data.email) or.push({ email: data.email });

    const existing = or.length
      ? await this.leadModel.findOne({ organizationId, deletedAt: null, $or: or })
      : null;
    const value = data.budget ? (data.budget.max ?? data.budget.min ?? undefined) : undefined;

    if (existing) {
      existing.intent = intent;
      existing.score = intent.score;
      existing.customFields = this.mergeFields(existing.customFields ?? [], toDetails(data));
      if (existing.value === undefined && value !== undefined) {
        existing.value = value;
        if (data.budget?.currency) existing.currency = data.budget.currency;
      }
      if (data.name && /^WhatsApp \d{4}$/.test(existing.firstName)) {
        Object.assign(existing, this.splitName(data.name));
      }
      if (!existing.phone && data.phone) existing.phone = data.phone;
      if (!existing.email && data.email) existing.email = data.email;
      existing.markModified("intent");
      await existing.save();
      return { lead: existing, created: false };
    }

    const leadDefaults = (await this.settingsModel.findOne({ organizationId }).lean())?.leadDefaults;
    const fallbackName = data.phone ? `WhatsApp ${data.phone.replace(/\D/g, "").slice(-4)}` : "Chat lead";
    const lead = await this.leadModel.create({
      organizationId,
      ...this.splitName(data.name ?? fallbackName),
      phone: data.phone ?? undefined,
      email: data.email ?? undefined,
      source: LeadSource.WHATSAPP,
      pipelineId: leadDefaults?.pipelineId,
      stageId: leadDefaults?.stageId,
      assignedTo: leadDefaults?.assignTo,
      value,
      ...(data.budget?.currency ? { currency: data.budget.currency } : {}),
      score: intent.score,
      intent,
      customFields: this.mergeFields([], toDetails(data)),
    });
    return { lead, created: true };
  }

  private splitName(name: string): { firstName: string; lastName?: string } {
    const [firstName, ...rest] = name.trim().split(/\s+/);
    return { firstName, lastName: rest.length ? rest.join(" ") : undefined };
  }

  private mergeFields(current: CustomField[], data: Omit<KnownLeadDetails, "name">): CustomField[] {
    const owned = new Set(Object.values(FIELD_KEYS));
    const kept = current.filter((f) => !owned.has(f.key));
    const add = (key: string, label: string, value: string | null) =>
      value ? [{ key, label, value, type: "text" } as CustomField] : [];
    return [
      ...kept,
      ...add(FIELD_KEYS.requirement, "Requirement", data.requirement),
      ...add(FIELD_KEYS.location, "Location", data.location),
      ...add(FIELD_KEYS.timeline, "Timeline", data.timeline),
      ...add(FIELD_KEYS.budget, "Budget", data.budget),
    ];
  }
}

function toDetails(data: ExtractedLeadData): KnownLeadDetails {
  const { name, requirement, location, timeline, budget } = data;
  return { name, requirement, location, timeline, budget: budget?.text || null };
}
