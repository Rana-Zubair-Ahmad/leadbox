import { Controller, Get, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { RequirePermissions } from "../../common/decorators/require-permissions.decorator";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { PermissionsGuard } from "../../common/guards/permissions.guard";
import { TenantGuard } from "../../common/guards/tenant.guard";
import { RequestUser } from "@leadbox/shared";
import { PermissionsService } from "./services/permissions.service";
import { PermissionSummaryDto } from "./dto/role.dto";

@ApiTags("Permissions")
@Controller("permissions")
@UseGuards(JwtAuthGuard, TenantGuard, PermissionsGuard)
@ApiBearerAuth()
export class PermissionsController {
  constructor(private readonly permissionsService: PermissionsService) {}

  @Get()
  @RequirePermissions("roles:read")
  @ApiOperation({ summary: "List the global permission catalog" })
  @ApiResponse({ status: 200, type: [PermissionSummaryDto] })
  list(@CurrentUser() _user: RequestUser): Promise<PermissionSummaryDto[]> {
    return this.permissionsService.listCatalog();
  }
}
