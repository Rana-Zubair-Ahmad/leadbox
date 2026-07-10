import { Controller, Get, Param, Patch, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger";
import { RequestUser } from "@leadbox/shared";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { RequirePermissions } from "../../common/decorators/require-permissions.decorator";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { PermissionsGuard } from "../../common/guards/permissions.guard";
import { TenantGuard } from "../../common/guards/tenant.guard";
import { NotificationSummaryDto } from "./dto/notification.dto";
import { NotificationsService } from "./notifications.service";

@ApiTags("Notifications")
@Controller("notifications")
@UseGuards(JwtAuthGuard, TenantGuard, PermissionsGuard)
@ApiBearerAuth()
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get()
  @RequirePermissions("tasks:read")
  @ApiOperation({ summary: "List notifications for current user" })
  @ApiResponse({ status: 200, type: [NotificationSummaryDto] })
  list(@CurrentUser() user: RequestUser): Promise<NotificationSummaryDto[]> {
    return this.notificationsService.list(user.organizationId, user.sub);
  }

  @Get("unread-count")
  @RequirePermissions("tasks:read")
  @ApiOperation({ summary: "Get unread notification count" })
  @ApiResponse({ status: 200, schema: { properties: { count: { type: "number" } } } })
  async unreadCount(@CurrentUser() user: RequestUser): Promise<{ count: number }> {
    const count = await this.notificationsService.unreadCount(user.organizationId, user.sub);
    return { count };
  }

  @Patch("read-all")
  @RequirePermissions("tasks:read")
  @ApiOperation({ summary: "Mark all notifications as read" })
  @ApiResponse({ status: 200 })
  async markAllRead(@CurrentUser() user: RequestUser): Promise<{ success: boolean }> {
    await this.notificationsService.markAllRead(user.organizationId, user.sub);
    return { success: true };
  }

  @Patch(":id/read")
  @RequirePermissions("tasks:read")
  @ApiOperation({ summary: "Mark notification as read" })
  @ApiResponse({ status: 200, type: NotificationSummaryDto })
  markRead(
    @CurrentUser() user: RequestUser,
    @Param("id") id: string,
  ): Promise<NotificationSummaryDto> {
    return this.notificationsService.markRead(user.organizationId, user.sub, id);
  }
}
