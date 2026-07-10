import { Injectable, NotFoundException } from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { Model } from "mongoose";
import { NotificationSummary } from "@leadbox/shared";
import { Notification, NotificationDocument } from "../../database/schemas/notification.schema";

@Injectable()
export class NotificationsService {
  constructor(
    @InjectModel(Notification.name) private readonly notificationModel: Model<Notification>,
  ) {}

  async list(organizationId: string, userId: string): Promise<NotificationSummary[]> {
    const items = await this.notificationModel
      .find({ organizationId, userId })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean<NotificationDocument[]>();

    return items.map(toNotificationSummary);
  }

  async markRead(
    organizationId: string,
    userId: string,
    notificationId: string,
  ): Promise<NotificationSummary> {
    const notification = await this.notificationModel.findOne({
      _id: notificationId,
      organizationId,
      userId,
    });
    if (!notification) throw new NotFoundException("Notification not found");

    notification.isRead = true;
    notification.readAt = new Date();
    await notification.save();
    return toNotificationSummary(notification);
  }

  async markAllRead(organizationId: string, userId: string): Promise<void> {
    await this.notificationModel.updateMany(
      { organizationId, userId, isRead: false },
      { isRead: true, readAt: new Date() },
    );
  }

  async unreadCount(organizationId: string, userId: string): Promise<number> {
    return this.notificationModel.countDocuments({ organizationId, userId, isRead: false });
  }
}

function toNotificationSummary(notification: NotificationDocument): NotificationSummary {
  return {
    id: notification._id.toString(),
    type: notification.type,
    title: notification.title,
    body: notification.body,
    link: notification.link,
    isRead: notification.isRead,
    readAt: notification.readAt?.toISOString(),
    createdAt: (notification as { createdAt?: Date }).createdAt?.toISOString() ?? new Date().toISOString(),
  };
}
