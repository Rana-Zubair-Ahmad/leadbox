import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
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
  CreateTaskDto,
  TaskListQueryDto,
  TaskListResponseDto,
  TaskMetricsDto,
  TaskSummaryDto,
  UpdateTaskDto,
} from "./dto/task.dto";
import { TasksService } from "./tasks.service";

@ApiTags("Tasks")
@Controller("tasks")
@UseGuards(JwtAuthGuard, TenantGuard, PermissionsGuard)
@ApiBearerAuth()
export class TasksController {
  constructor(private readonly tasksService: TasksService) {}

  @Get("metrics")
  @RequirePermissions("tasks:read")
  @ApiOperation({ summary: "Get task dashboard metrics" })
  @ApiResponse({ status: 200, type: TaskMetricsDto })
  metrics(@CurrentUser() user: RequestUser): Promise<TaskMetricsDto> {
    return this.tasksService.getMetrics(user.organizationId, user.sub);
  }

  @Get()
  @RequirePermissions("tasks:read")
  @ApiOperation({ summary: "List tasks with filters" })
  @ApiResponse({ status: 200, type: TaskListResponseDto })
  list(
    @CurrentUser() user: RequestUser,
    @Query() query: TaskListQueryDto,
  ): Promise<TaskListResponseDto> {
    return this.tasksService.list(user.organizationId, query);
  }

  @Post()
  @RequirePermissions("tasks:write")
  @ApiOperation({ summary: "Create a task" })
  @ApiResponse({ status: 201, type: TaskSummaryDto })
  create(
    @CurrentUser() user: RequestUser,
    @Body() dto: CreateTaskDto,
  ): Promise<TaskSummaryDto> {
    return this.tasksService.create(user.organizationId, dto, user.sub);
  }

  @Get(":id")
  @RequirePermissions("tasks:read")
  @ApiOperation({ summary: "Get task by ID" })
  @ApiResponse({ status: 200, type: TaskSummaryDto })
  get(@CurrentUser() user: RequestUser, @Param("id") id: string): Promise<TaskSummaryDto> {
    return this.tasksService.getById(user.organizationId, id);
  }

  @Patch(":id")
  @RequirePermissions("tasks:write")
  @ApiOperation({ summary: "Update a task" })
  @ApiResponse({ status: 200, type: TaskSummaryDto })
  update(
    @CurrentUser() user: RequestUser,
    @Param("id") id: string,
    @Body() dto: UpdateTaskDto,
  ): Promise<TaskSummaryDto> {
    return this.tasksService.update(user.organizationId, id, dto);
  }

  @Patch(":id/complete")
  @RequirePermissions("tasks:write")
  @ApiOperation({ summary: "Mark task as completed" })
  @ApiResponse({ status: 200, type: TaskSummaryDto })
  complete(
    @CurrentUser() user: RequestUser,
    @Param("id") id: string,
  ): Promise<TaskSummaryDto> {
    return this.tasksService.complete(user.organizationId, id, user.sub);
  }

  @Delete(":id")
  @HttpCode(204)
  @RequirePermissions("tasks:write")
  @ApiOperation({ summary: "Delete a task" })
  @ApiResponse({ status: 204 })
  async remove(@CurrentUser() user: RequestUser, @Param("id") id: string): Promise<void> {
    await this.tasksService.remove(user.organizationId, id);
  }
}
