import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger";
import { RequestUser } from "@leadbox/shared";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { RequirePermissions } from "../../common/decorators/require-permissions.decorator";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { PermissionsGuard } from "../../common/guards/permissions.guard";
import { TenantGuard } from "../../common/guards/tenant.guard";
import {
  CreateReminderDto,
  ReminderListQueryDto,
  ReminderListResponseDto,
  ReminderSummaryDto,
} from "./dto/reminder.dto";
import { RemindersService } from "./reminders.service";

@ApiTags("Reminders")
@Controller("reminders")
@UseGuards(JwtAuthGuard, TenantGuard, PermissionsGuard)
@ApiBearerAuth()
export class RemindersController {
  constructor(private readonly remindersService: RemindersService) {}

  @Get()
  @RequirePermissions("tasks:read")
  @ApiOperation({ summary: "List reminders for current user" })
  @ApiResponse({ status: 200, type: ReminderListResponseDto })
  list(
    @CurrentUser() user: RequestUser,
    @Query() query: ReminderListQueryDto,
  ): Promise<ReminderListResponseDto> {
    return this.remindersService.list(user.organizationId, user.sub, query);
  }

  @Get("upcoming")
  @RequirePermissions("tasks:read")
  @ApiOperation({ summary: "List upcoming reminders (next 7 days)" })
  @ApiResponse({ status: 200, type: [ReminderSummaryDto] })
  upcoming(@CurrentUser() user: RequestUser): Promise<ReminderSummaryDto[]> {
    return this.remindersService.listUpcoming(user.organizationId, user.sub);
  }

  @Post()
  @RequirePermissions("tasks:write")
  @ApiOperation({ summary: "Schedule a reminder" })
  @ApiResponse({ status: 201, type: ReminderSummaryDto })
  create(
    @CurrentUser() user: RequestUser,
    @Body() dto: CreateReminderDto,
  ): Promise<ReminderSummaryDto> {
    return this.remindersService.create(user.organizationId, user.sub, dto);
  }

  @Patch(":id/cancel")
  @RequirePermissions("tasks:write")
  @ApiOperation({ summary: "Cancel a scheduled reminder" })
  @ApiResponse({ status: 200, type: ReminderSummaryDto })
  cancel(
    @CurrentUser() user: RequestUser,
    @Param("id") id: string,
  ): Promise<ReminderSummaryDto> {
    return this.remindersService.cancel(user.organizationId, user.sub, id);
  }
}
