import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger";
import { RequestUser } from "@leadbox/shared";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { RequirePermissions } from "../../common/decorators/require-permissions.decorator";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { PermissionsGuard } from "../../common/guards/permissions.guard";
import { TenantGuard } from "../../common/guards/tenant.guard";
import { CreateRoleDto, RoleSummaryDto, UpdateRoleDto } from "./dto/role.dto";
import { RolesService } from "./services/roles.service";

@ApiTags("Roles")
@Controller("roles")
@UseGuards(JwtAuthGuard, TenantGuard, PermissionsGuard)
@ApiBearerAuth()
export class RolesController {
  constructor(private readonly rolesService: RolesService) {}

  @Get()
  @RequirePermissions("roles:read")
  @ApiOperation({ summary: "List roles for the current organization" })
  @ApiResponse({ status: 200, type: [RoleSummaryDto] })
  list(@CurrentUser() user: RequestUser): Promise<RoleSummaryDto[]> {
    return this.rolesService.list(user.organizationId);
  }

  @Get(":id")
  @RequirePermissions("roles:read")
  @ApiOperation({ summary: "Get a role by ID" })
  @ApiResponse({ status: 200, type: RoleSummaryDto })
  get(@CurrentUser() user: RequestUser, @Param("id") id: string): Promise<RoleSummaryDto> {
    return this.rolesService.getById(user.organizationId, id);
  }

  @Post()
  @RequirePermissions("roles:write")
  @ApiOperation({ summary: "Create a custom role" })
  @ApiResponse({ status: 201, type: RoleSummaryDto })
  create(
    @CurrentUser() user: RequestUser,
    @Body() dto: CreateRoleDto,
  ): Promise<RoleSummaryDto> {
    return this.rolesService.create(user.organizationId, dto);
  }

  @Patch(":id")
  @RequirePermissions("roles:write")
  @ApiOperation({ summary: "Update a custom role" })
  @ApiResponse({ status: 200, type: RoleSummaryDto })
  update(
    @CurrentUser() user: RequestUser,
    @Param("id") id: string,
    @Body() dto: UpdateRoleDto,
  ): Promise<RoleSummaryDto> {
    return this.rolesService.update(user.organizationId, id, dto);
  }

  @Delete(":id")
  @HttpCode(204)
  @RequirePermissions("roles:write")
  @ApiOperation({ summary: "Delete a custom role" })
  @ApiResponse({ status: 204 })
  async remove(@CurrentUser() user: RequestUser, @Param("id") id: string): Promise<void> {
    await this.rolesService.remove(user.organizationId, id);
  }
}
