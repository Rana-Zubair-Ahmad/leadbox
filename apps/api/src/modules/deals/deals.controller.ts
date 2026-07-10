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
  CreateDealDto,
  DealListQueryDto,
  DealListResponseDto,
  DealMetricsDto,
  DealSummaryDto,
  LoseDealDto,
  MoveDealStageDto,
  UpdateDealDto,
} from "./dto/deal.dto";
import { DealsService } from "./deals.service";

@ApiTags("Deals")
@Controller("deals")
@UseGuards(JwtAuthGuard, TenantGuard, PermissionsGuard)
@ApiBearerAuth()
export class DealsController {
  constructor(private readonly dealsService: DealsService) {}

  @Get("metrics")
  @RequirePermissions("deals:read")
  @ApiOperation({ summary: "Get deal dashboard metrics" })
  @ApiResponse({ status: 200, type: DealMetricsDto })
  metrics(@CurrentUser() user: RequestUser): Promise<DealMetricsDto> {
    return this.dealsService.getMetrics(user.organizationId);
  }

  @Get()
  @RequirePermissions("deals:read")
  @ApiOperation({ summary: "List deals with filters" })
  @ApiResponse({ status: 200, type: DealListResponseDto })
  list(
    @CurrentUser() user: RequestUser,
    @Query() query: DealListQueryDto,
  ): Promise<DealListResponseDto> {
    return this.dealsService.list(user.organizationId, query);
  }

  @Post()
  @RequirePermissions("deals:write")
  @ApiOperation({ summary: "Create a deal" })
  @ApiResponse({ status: 201, type: DealSummaryDto })
  create(
    @CurrentUser() user: RequestUser,
    @Body() dto: CreateDealDto,
  ): Promise<DealSummaryDto> {
    return this.dealsService.create(user.organizationId, dto, user.sub);
  }

  @Get(":id")
  @RequirePermissions("deals:read")
  @ApiOperation({ summary: "Get deal by ID" })
  @ApiResponse({ status: 200, type: DealSummaryDto })
  get(@CurrentUser() user: RequestUser, @Param("id") id: string): Promise<DealSummaryDto> {
    return this.dealsService.getById(user.organizationId, id);
  }

  @Patch(":id")
  @RequirePermissions("deals:write")
  @ApiOperation({ summary: "Update a deal" })
  @ApiResponse({ status: 200, type: DealSummaryDto })
  update(
    @CurrentUser() user: RequestUser,
    @Param("id") id: string,
    @Body() dto: UpdateDealDto,
  ): Promise<DealSummaryDto> {
    return this.dealsService.update(user.organizationId, id, dto);
  }

  @Delete(":id")
  @HttpCode(204)
  @RequirePermissions("deals:write")
  @ApiOperation({ summary: "Delete a deal" })
  @ApiResponse({ status: 204 })
  async remove(@CurrentUser() user: RequestUser, @Param("id") id: string): Promise<void> {
    await this.dealsService.remove(user.organizationId, id);
  }

  @Patch(":id/stage")
  @RequirePermissions("deals:write")
  @ApiOperation({ summary: "Move deal to a different stage" })
  @ApiResponse({ status: 200, type: DealSummaryDto })
  moveStage(
    @CurrentUser() user: RequestUser,
    @Param("id") id: string,
    @Body() dto: MoveDealStageDto,
  ): Promise<DealSummaryDto> {
    return this.dealsService.moveStage(user.organizationId, id, dto, user.sub);
  }

  @Patch(":id/win")
  @RequirePermissions("deals:write")
  @ApiOperation({ summary: "Mark deal as won" })
  @ApiResponse({ status: 200, type: DealSummaryDto })
  markWon(@CurrentUser() user: RequestUser, @Param("id") id: string): Promise<DealSummaryDto> {
    return this.dealsService.markWon(user.organizationId, id, user.sub);
  }

  @Patch(":id/lose")
  @RequirePermissions("deals:write")
  @ApiOperation({ summary: "Mark deal as lost" })
  @ApiResponse({ status: 200, type: DealSummaryDto })
  markLost(
    @CurrentUser() user: RequestUser,
    @Param("id") id: string,
    @Body() dto: LoseDealDto,
  ): Promise<DealSummaryDto> {
    return this.dealsService.markLost(user.organizationId, id, dto, user.sub);
  }
}
