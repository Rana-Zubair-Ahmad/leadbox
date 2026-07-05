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
import { InviteResponseDto, InviteUserDto, UpdateUserDto, UserSummaryDto } from "./dto/user.dto";
import { UsersService } from "./users.service";

@ApiTags("Users")
@Controller("users")
@UseGuards(JwtAuthGuard, TenantGuard, PermissionsGuard)
@ApiBearerAuth()
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @RequirePermissions("users:read")
  @ApiOperation({ summary: "List organization users" })
  @ApiResponse({ status: 200, type: [UserSummaryDto] })
  list(@CurrentUser() user: RequestUser): Promise<UserSummaryDto[]> {
    return this.usersService.list(user.organizationId);
  }

  @Post("invite")
  @RequirePermissions("users:write")
  @ApiOperation({ summary: "Invite a user to the organization" })
  @ApiResponse({ status: 201, type: InviteResponseDto })
  async invite(
    @CurrentUser() user: RequestUser,
    @Body() dto: InviteUserDto,
  ): Promise<InviteResponseDto> {
    return this.usersService.invite(user.organizationId, dto, user.email);
  }

  @Get(":id")
  @RequirePermissions("users:read")
  @ApiOperation({ summary: "Get user by ID" })
  @ApiResponse({ status: 200, type: UserSummaryDto })
  get(@CurrentUser() user: RequestUser, @Param("id") id: string): Promise<UserSummaryDto> {
    return this.usersService.getById(user.organizationId, id);
  }

  @Patch(":id")
  @RequirePermissions("users:write")
  @ApiOperation({ summary: "Update a user" })
  @ApiResponse({ status: 200, type: UserSummaryDto })
  update(
    @CurrentUser() user: RequestUser,
    @Param("id") id: string,
    @Body() dto: UpdateUserDto,
  ): Promise<UserSummaryDto> {
    return this.usersService.update(user.organizationId, id, dto, user.sub);
  }

  @Delete(":id")
  @HttpCode(204)
  @RequirePermissions("users:write")
  @ApiOperation({ summary: "Deactivate a user" })
  @ApiResponse({ status: 204 })
  async remove(@CurrentUser() user: RequestUser, @Param("id") id: string): Promise<void> {
    await this.usersService.deactivate(user.organizationId, id, user.sub);
  }
}
