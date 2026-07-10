import { Controller, Get, Query, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger";
import { RequestUser } from "@leadbox/shared";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { RequirePermissions } from "../../common/decorators/require-permissions.decorator";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { PermissionsGuard } from "../../common/guards/permissions.guard";
import { TenantGuard } from "../../common/guards/tenant.guard";
import { AnalyticsService } from "./analytics.service";
import {
  AnalyticsOverviewDto,
  AnalyticsQueryDto,
  AnalyticsTrendsDto,
  ConversionMetricsDto,
  LostReasonItemDto,
  PipelineFunnelDto,
  SourceBreakdownItemDto,
} from "./dto/analytics.dto";

@ApiTags("Analytics")
@Controller("analytics")
@UseGuards(JwtAuthGuard, TenantGuard, PermissionsGuard)
@ApiBearerAuth()
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Get("overview")
  @RequirePermissions("reports:read")
  @ApiOperation({ summary: "Get analytics KPI overview" })
  @ApiResponse({ status: 200, type: AnalyticsOverviewDto })
  overview(@CurrentUser() user: RequestUser): Promise<AnalyticsOverviewDto> {
    return this.analyticsService.getOverview(user.organizationId);
  }

  @Get("funnel")
  @RequirePermissions("reports:read")
  @ApiOperation({ summary: "Get pipeline funnel by stage" })
  @ApiResponse({ status: 200, type: PipelineFunnelDto })
  funnel(
    @CurrentUser() user: RequestUser,
    @Query() query: AnalyticsQueryDto,
  ): Promise<PipelineFunnelDto> {
    return this.analyticsService.getFunnel(user.organizationId, query);
  }

  @Get("conversion")
  @RequirePermissions("reports:read")
  @ApiOperation({ summary: "Get conversion and win-rate metrics" })
  @ApiResponse({ status: 200, type: ConversionMetricsDto })
  conversion(@CurrentUser() user: RequestUser): Promise<ConversionMetricsDto> {
    return this.analyticsService.getConversion(user.organizationId);
  }

  @Get("by-source")
  @RequirePermissions("reports:read")
  @ApiOperation({ summary: "Get lead breakdown by source" })
  @ApiResponse({ status: 200, type: SourceBreakdownItemDto, isArray: true })
  bySource(@CurrentUser() user: RequestUser): Promise<SourceBreakdownItemDto[]> {
    return this.analyticsService.getBySource(user.organizationId);
  }

  @Get("lost-reasons")
  @RequirePermissions("reports:read")
  @ApiOperation({ summary: "Get top lost deal reasons" })
  @ApiResponse({ status: 200, type: LostReasonItemDto, isArray: true })
  lostReasons(@CurrentUser() user: RequestUser): Promise<LostReasonItemDto[]> {
    return this.analyticsService.getLostReasons(user.organizationId);
  }

  @Get("trends")
  @RequirePermissions("reports:read")
  @ApiOperation({ summary: "Get daily trends for leads and deals" })
  @ApiResponse({ status: 200, type: AnalyticsTrendsDto })
  trends(
    @CurrentUser() user: RequestUser,
    @Query() query: AnalyticsQueryDto,
  ): Promise<AnalyticsTrendsDto> {
    return this.analyticsService.getTrends(user.organizationId, query);
  }
}
