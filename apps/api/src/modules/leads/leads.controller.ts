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
  ActivitySummaryDto,
  AssignLeadDto,
  CreateLeadDto,
  CreateNoteDto,
  LeadListQueryDto,
  LeadListResponseDto,
  LeadMetricsDto,
  LeadSummaryDto,
  MoveStageDto,
  NoteSummaryDto,
  ConvertLeadDto,
  ConvertLeadResultDto,
  UpdateLeadDto,
} from "./dto/lead.dto";
import { LeadsService } from "./leads.service";

@ApiTags("Leads")
@Controller("leads")
@UseGuards(JwtAuthGuard, TenantGuard, PermissionsGuard)
@ApiBearerAuth()
export class LeadsController {
  constructor(private readonly leadsService: LeadsService) {}

  @Get("metrics")
  @RequirePermissions("leads:read")
  @ApiOperation({ summary: "Get lead dashboard metrics" })
  @ApiResponse({ status: 200, type: LeadMetricsDto })
  metrics(@CurrentUser() user: RequestUser): Promise<LeadMetricsDto> {
    return this.leadsService.getMetrics(user.organizationId);
  }

  @Get()
  @RequirePermissions("leads:read")
  @ApiOperation({ summary: "List leads with filters" })
  @ApiResponse({ status: 200, type: LeadListResponseDto })
  list(
    @CurrentUser() user: RequestUser,
    @Query() query: LeadListQueryDto,
  ): Promise<LeadListResponseDto> {
    return this.leadsService.list(user.organizationId, query);
  }

  @Post()
  @RequirePermissions("leads:write")
  @ApiOperation({ summary: "Create a lead" })
  @ApiResponse({ status: 201, type: LeadSummaryDto })
  create(
    @CurrentUser() user: RequestUser,
    @Body() dto: CreateLeadDto,
  ): Promise<LeadSummaryDto> {
    return this.leadsService.create(user.organizationId, dto, user.sub);
  }

  @Get(":id")
  @RequirePermissions("leads:read")
  @ApiOperation({ summary: "Get lead by ID" })
  @ApiResponse({ status: 200, type: LeadSummaryDto })
  get(@CurrentUser() user: RequestUser, @Param("id") id: string): Promise<LeadSummaryDto> {
    return this.leadsService.getById(user.organizationId, id);
  }

  @Patch(":id")
  @RequirePermissions("leads:write")
  @ApiOperation({ summary: "Update a lead" })
  @ApiResponse({ status: 200, type: LeadSummaryDto })
  update(
    @CurrentUser() user: RequestUser,
    @Param("id") id: string,
    @Body() dto: UpdateLeadDto,
  ): Promise<LeadSummaryDto> {
    return this.leadsService.update(user.organizationId, id, dto, user.sub);
  }

  @Delete(":id")
  @HttpCode(204)
  @RequirePermissions("leads:delete")
  @ApiOperation({ summary: "Delete a lead" })
  @ApiResponse({ status: 204 })
  async remove(@CurrentUser() user: RequestUser, @Param("id") id: string): Promise<void> {
    await this.leadsService.remove(user.organizationId, id);
  }

  @Patch(":id/assign")
  @RequirePermissions("leads:assign")
  @ApiOperation({ summary: "Assign lead to user or team" })
  @ApiResponse({ status: 200, type: LeadSummaryDto })
  assign(
    @CurrentUser() user: RequestUser,
    @Param("id") id: string,
    @Body() dto: AssignLeadDto,
  ): Promise<LeadSummaryDto> {
    return this.leadsService.assign(user.organizationId, id, dto, user.sub);
  }

  @Patch(":id/stage")
  @RequirePermissions("leads:write")
  @ApiOperation({ summary: "Move lead to a different stage" })
  @ApiResponse({ status: 200, type: LeadSummaryDto })
  moveStage(
    @CurrentUser() user: RequestUser,
    @Param("id") id: string,
    @Body() dto: MoveStageDto,
  ): Promise<LeadSummaryDto> {
    return this.leadsService.moveStage(user.organizationId, id, dto, user.sub);
  }

  @Post(":id/convert")
  @RequirePermissions("leads:write", "customers:write")
  @ApiOperation({ summary: "Convert lead to customer (and optional deal)" })
  @ApiResponse({ status: 201, type: ConvertLeadResultDto })
  convert(
    @CurrentUser() user: RequestUser,
    @Param("id") id: string,
    @Body() dto: ConvertLeadDto,
  ): Promise<ConvertLeadResultDto> {
    return this.leadsService.convert(user.organizationId, id, dto, user.sub);
  }

  @Get(":id/activities")
  @RequirePermissions("leads:read")
  @ApiOperation({ summary: "List lead activity timeline" })
  @ApiResponse({ status: 200, type: [ActivitySummaryDto] })
  activities(
    @CurrentUser() user: RequestUser,
    @Param("id") id: string,
  ): Promise<ActivitySummaryDto[]> {
    return this.leadsService.listActivities(user.organizationId, id);
  }

  @Get(":id/notes")
  @RequirePermissions("leads:read")
  @ApiOperation({ summary: "List lead notes" })
  @ApiResponse({ status: 200, type: [NoteSummaryDto] })
  notes(
    @CurrentUser() user: RequestUser,
    @Param("id") id: string,
  ): Promise<NoteSummaryDto[]> {
    return this.leadsService.listNotes(user.organizationId, id);
  }

  @Post(":id/notes")
  @RequirePermissions("leads:write")
  @ApiOperation({ summary: "Add a note to a lead" })
  @ApiResponse({ status: 201, type: NoteSummaryDto })
  createNote(
    @CurrentUser() user: RequestUser,
    @Param("id") id: string,
    @Body() dto: CreateNoteDto,
  ): Promise<NoteSummaryDto> {
    return this.leadsService.createNote(user.organizationId, id, dto, user.sub);
  }
}
