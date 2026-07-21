import { Injectable } from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { FilterQuery, Model } from "mongoose";
import { AuditAction, AuditLogListResponse, AuditLogSummary } from "@leadbox/shared";
import { AuditLog, AuditLogDocument } from "../../database/schemas/audit-log.schema";
import { User } from "../../database/schemas/user.schema";

export interface RecordAuditInput {
  organizationId: string;
  userId?: string;
  action: AuditAction;
  resource: string;
  resourceId?: string;
  changes?: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
}

@Injectable()
export class AuditService {
  constructor(
    @InjectModel(AuditLog.name) private readonly auditModel: Model<AuditLog>,
    @InjectModel(User.name) private readonly userModel: Model<User>,
  ) {}

  async record(input: RecordAuditInput): Promise<void> {
    await this.auditModel.create({
      organizationId: input.organizationId,
      userId: input.userId,
      action: input.action,
      resource: input.resource,
      resourceId: input.resourceId,
      changes: input.changes,
      ipAddress: input.ipAddress,
      userAgent: input.userAgent,
    });
  }

  async list(
    organizationId: string,
    query: {
      page?: number;
      limit?: number;
      action?: AuditAction;
      resource?: string;
    },
  ): Promise<AuditLogListResponse> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 50;
    const filter: FilterQuery<AuditLog> = { organizationId };
    if (query.action) filter.action = query.action;
    if (query.resource) filter.resource = query.resource;

    const [items, total] = await Promise.all([
      this.auditModel
        .find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean<AuditLogDocument[]>(),
      this.auditModel.countDocuments(filter),
    ]);

    const userIds = [...new Set(items.map((i) => i.userId?.toString()).filter(Boolean))] as string[];
    const users = await this.userModel
      .find({ _id: { $in: userIds }, organizationId })
      .lean();
    const userMap = new Map(
      users.map((u) => [u._id.toString(), `${u.firstName} ${u.lastName}`.trim()]),
    );

    return {
      items: items.map((item) => ({
        id: item._id.toString(),
        userId: item.userId?.toString(),
        userName: item.userId ? userMap.get(item.userId.toString()) : undefined,
        action: item.action,
        resource: item.resource,
        resourceId: item.resourceId,
        changes: item.changes,
        ipAddress: item.ipAddress,
        createdAt:
          (item as { createdAt?: Date }).createdAt?.toISOString() ?? new Date().toISOString(),
      })),
      total,
      page,
      limit,
    };
  }
}
