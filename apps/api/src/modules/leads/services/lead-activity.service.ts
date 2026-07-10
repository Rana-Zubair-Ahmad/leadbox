import { Injectable } from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { Model } from "mongoose";
import { ActivityType } from "@leadbox/shared";
import { Activity } from "../../../database/schemas/activity.schema";

@Injectable()
export class LeadActivityService {
  constructor(@InjectModel(Activity.name) private readonly activityModel: Model<Activity>) {}

  async record(params: {
    organizationId: string;
    type: ActivityType;
    actorId?: string;
    leadId?: string;
    customerId?: string;
    dealId?: string;
    metadata?: Record<string, unknown>;
  }): Promise<void> {
    await this.activityModel.create({
      organizationId: params.organizationId,
      type: params.type,
      actorId: params.actorId,
      leadId: params.leadId,
      customerId: params.customerId,
      dealId: params.dealId,
      metadata: params.metadata ?? {},
    });
  }
}
