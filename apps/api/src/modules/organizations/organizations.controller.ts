import { Body, Controller, Get, Patch, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger";
import { RequestUser } from "@leadbox/shared";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { RequirePermissions } from "../../common/decorators/require-permissions.decorator";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { PermissionsGuard } from "../../common/guards/permissions.guard";
import { TenantGuard } from "../../common/guards/tenant.guard";
import {
  OrganizationSettingsDto,
  OrganizationSummaryDto,
  UpdateOrganizationDto,
  UpdateSettingsDto,
} from "./dto/organization.dto";
import { OrganizationsService } from "./organizations.service";
import { SettingsService } from "./settings.service";

@ApiTags("Organizations")
@Controller("organizations")
@UseGuards(JwtAuthGuard, TenantGuard, PermissionsGuard)
@ApiBearerAuth()
export class OrganizationsController {
  constructor(
    private readonly organizationsService: OrganizationsService,
    private readonly settingsService: SettingsService,
  ) {}

  @Get("me")
  @RequirePermissions("settings:read")
  @ApiOperation({ summary: "Get current organization profile" })
  @ApiResponse({ status: 200, type: OrganizationSummaryDto })
  getMe(@CurrentUser() user: RequestUser): Promise<OrganizationSummaryDto> {
    return this.organizationsService.getById(user.organizationId);
  }

  @Patch("me")
  @RequirePermissions("settings:write")
  @ApiOperation({ summary: "Update current organization profile" })
  @ApiResponse({ status: 200, type: OrganizationSummaryDto })
  updateMe(
    @CurrentUser() user: RequestUser,
    @Body() dto: UpdateOrganizationDto,
  ): Promise<OrganizationSummaryDto> {
    return this.organizationsService.update(user.organizationId, dto);
  }

  @Get("me/settings")
  @RequirePermissions("settings:read")
  @ApiOperation({ summary: "Get organization settings" })
  @ApiResponse({ status: 200, type: OrganizationSettingsDto })
  getSettings(@CurrentUser() user: RequestUser): Promise<OrganizationSettingsDto> {
    return this.settingsService.get(user.organizationId);
  }

  @Patch("me/settings")
  @RequirePermissions("settings:write")
  @ApiOperation({ summary: "Update organization settings" })
  @ApiResponse({ status: 200, type: OrganizationSettingsDto })
  updateSettings(
    @CurrentUser() user: RequestUser,
    @Body() dto: UpdateSettingsDto,
  ): Promise<OrganizationSettingsDto> {
    return this.settingsService.update(user.organizationId, dto);
  }
}
