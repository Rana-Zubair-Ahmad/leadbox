import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { FilterQuery, Model } from "mongoose";
import {
  NotificationType,
  ReminderListResponse,
  ReminderStatus,
  ReminderSummary,
} from "@leadbox/shared";
import { Reminder, ReminderDocument } from "../../database/schemas/reminder.schema";
import { Notification } from "../../database/schemas/notification.schema";
import { TenantScopedRepository } from "../../common/tenant/tenant-scoped.repository";
import { CreateReminderDto, ReminderListQueryDto } from "./dto/reminder.dto";

@Injectable()
export class RemindersService {
  constructor(
    @InjectModel(Reminder.name) private readonly reminderModel: Model<Reminder>,
    @InjectModel(Notification.name) private readonly notificationModel: Model<Notification>,
  ) {}

  async list(
    organizationId: string,
    userId: string,
    query: ReminderListQueryDto,
  ): Promise<ReminderListResponse> {
    await this.processDueReminders(organizationId, userId);

    const page = query.page ?? 1;
    const limit = query.limit ?? 50;
    const filter: FilterQuery<Reminder> = {
      organizationId,
      userId,
      status: { $ne: ReminderStatus.CANCELLED },
    };
    if (query.leadId) filter.leadId = query.leadId;

    const [items, total] = await Promise.all([
      this.reminderModel
        .find(filter)
        .sort({ remindAt: 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean<ReminderDocument[]>(),
      this.reminderModel.countDocuments(filter),
    ]);

    return {
      items: items.map(toReminderSummary),
      total,
      page,
      limit,
    };
  }

  async listUpcoming(organizationId: string, userId: string): Promise<ReminderSummary[]> {
    await this.processDueReminders(organizationId, userId);

    const now = new Date();
    const weekAhead = new Date(now);
    weekAhead.setDate(weekAhead.getDate() + 7);

    const items = await this.reminderModel
      .find({
        organizationId,
        userId,
        status: ReminderStatus.SCHEDULED,
        remindAt: { $gte: now, $lte: weekAhead },
      })
      .sort({ remindAt: 1 })
      .limit(20)
      .lean<ReminderDocument[]>();

    return items.map(toReminderSummary);
  }

  async create(
    organizationId: string,
    userId: string,
    dto: CreateReminderDto,
  ): Promise<ReminderSummary> {
    const remindAt = new Date(dto.remindAt);
    if (Number.isNaN(remindAt.getTime())) {
      throw new BadRequestException("Invalid remindAt date");
    }

    const reminder = await this.reminderModel.create({
      organizationId,
      userId: dto.userId ?? userId,
      title: dto.title.trim(),
      message: dto.message?.trim(),
      remindAt,
      leadId: dto.leadId,
      customerId: dto.customerId,
      dealId: dto.dealId,
      taskId: dto.taskId,
      status: ReminderStatus.SCHEDULED,
    });

    return toReminderSummary(reminder);
  }

  async cancel(organizationId: string, userId: string, reminderId: string): Promise<ReminderSummary> {
    const reminder = await this.reminderModel.findOne({
      _id: reminderId,
      organizationId,
      userId,
    });
    if (!reminder) throw new NotFoundException("Reminder not found");

    reminder.status = ReminderStatus.CANCELLED;
    await reminder.save();
    return toReminderSummary(reminder);
  }

  /** Process due reminders for one user — creates in-app notifications. */
  async processDueReminders(organizationId: string, userId: string): Promise<number> {
    return this.deliverDue({ organizationId, userId });
  }

  /** Process all due reminders across tenants (BullMQ worker). */
  async processAllDueReminders(): Promise<number> {
    return this.deliverDue({});
  }

  private async deliverDue(scope: {
    organizationId?: string;
    userId?: string;
  }): Promise<number> {
    const now = new Date();
    const filter: FilterQuery<Reminder> = {
      status: ReminderStatus.SCHEDULED,
      remindAt: { $lte: now },
    };
    if (scope.organizationId) filter.organizationId = scope.organizationId;
    if (scope.userId) filter.userId = scope.userId;

    const due = await this.reminderModel.find(filter).lean<ReminderDocument[]>();
    if (due.length === 0) return 0;

    for (const reminder of due) {
      await this.notificationModel.create({
        organizationId: reminder.organizationId.toString(),
        userId: reminder.userId.toString(),
        type: NotificationType.REMINDER,
        title: reminder.title,
        body: reminder.message ?? "You have a scheduled reminder",
        link: reminder.leadId ? `/dashboard/leads` : "/dashboard/tasks",
        isRead: false,
      });

      await this.reminderModel.updateOne(
        { _id: reminder._id },
        { status: ReminderStatus.SENT, sentAt: now },
      );
    }

    return due.length;
  }
}

function toReminderSummary(reminder: ReminderDocument): ReminderSummary {
  return {
    id: reminder._id.toString(),
    userId: reminder.userId.toString(),
    leadId: reminder.leadId?.toString(),
    customerId: reminder.customerId?.toString(),
    dealId: reminder.dealId?.toString(),
    taskId: reminder.taskId?.toString(),
    title: reminder.title,
    message: reminder.message,
    remindAt: reminder.remindAt.toISOString(),
    status: reminder.status,
    sentAt: reminder.sentAt?.toISOString(),
    createdAt: (reminder as { createdAt?: Date }).createdAt?.toISOString() ?? new Date().toISOString(),
  };
}
