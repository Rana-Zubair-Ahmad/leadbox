import { Controller, Get, Param, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger";
import { RequestUser } from "@leadbox/shared";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { RequirePermissions } from "../../common/decorators/require-permissions.decorator";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { PermissionsGuard } from "../../common/guards/permissions.guard";
import { TenantGuard } from "../../common/guards/tenant.guard";
import { DealBoardDto, PipelineBoardDto, PipelineSummaryDto } from "./dto/pipeline.dto";
import { PipelinesService } from "./pipelines.service";

@ApiTags("Pipelines")
@Controller("pipelines")
@UseGuards(JwtAuthGuard, TenantGuard, PermissionsGuard)
@ApiBearerAuth()
export class PipelinesController {
  constructor(private readonly pipelinesService: PipelinesService) {}

  @Get()
  @RequirePermissions("leads:read")
  @ApiOperation({ summary: "List pipelines" })
  @ApiResponse({ status: 200, type: [PipelineSummaryDto] })
  list(@CurrentUser() user: RequestUser): Promise<PipelineSummaryDto[]> {
    return this.pipelinesService.list(user.organizationId);
  }

  @Get(":id/board")
  @RequirePermissions("leads:read")
  @ApiOperation({ summary: "Get pipeline Kanban board data" })
  @ApiResponse({ status: 200, type: PipelineBoardDto })
  board(
    @CurrentUser() user: RequestUser,
    @Param("id") id: string,
  ): Promise<PipelineBoardDto> {
    return this.pipelinesService.getBoard(user.organizationId, id);
  }

  @Get(":id/deals-board")
  @RequirePermissions("deals:read")
  @ApiOperation({ summary: "Get deals Kanban board data" })
  @ApiResponse({ status: 200, type: DealBoardDto })
  dealsBoard(
    @CurrentUser() user: RequestUser,
    @Param("id") id: string,
  ): Promise<DealBoardDto> {
    return this.pipelinesService.getDealsBoard(user.organizationId, id);
  }
}
