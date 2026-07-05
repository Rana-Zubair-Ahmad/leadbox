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
import {
  AddTeamMemberDto,
  CreateTeamDto,
  TeamMemberSummaryDto,
  TeamSummaryDto,
  UpdateTeamDto,
} from "./dto/team.dto";
import { TeamsService } from "./teams.service";

@ApiTags("Teams")
@Controller("teams")
@UseGuards(JwtAuthGuard, TenantGuard, PermissionsGuard)
@ApiBearerAuth()
export class TeamsController {
  constructor(private readonly teamsService: TeamsService) {}

  @Get()
  @RequirePermissions("teams:read")
  @ApiOperation({ summary: "List teams" })
  @ApiResponse({ status: 200, type: [TeamSummaryDto] })
  list(@CurrentUser() user: RequestUser): Promise<TeamSummaryDto[]> {
    return this.teamsService.list(user.organizationId);
  }

  @Post()
  @RequirePermissions("teams:write")
  @ApiOperation({ summary: "Create a team" })
  @ApiResponse({ status: 201, type: TeamSummaryDto })
  create(
    @CurrentUser() user: RequestUser,
    @Body() dto: CreateTeamDto,
  ): Promise<TeamSummaryDto> {
    return this.teamsService.create(user.organizationId, dto);
  }

  @Get(":id")
  @RequirePermissions("teams:read")
  @ApiOperation({ summary: "Get team by ID" })
  @ApiResponse({ status: 200, type: TeamSummaryDto })
  get(@CurrentUser() user: RequestUser, @Param("id") id: string): Promise<TeamSummaryDto> {
    return this.teamsService.getById(user.organizationId, id);
  }

  @Patch(":id")
  @RequirePermissions("teams:write")
  @ApiOperation({ summary: "Update a team" })
  @ApiResponse({ status: 200, type: TeamSummaryDto })
  update(
    @CurrentUser() user: RequestUser,
    @Param("id") id: string,
    @Body() dto: UpdateTeamDto,
  ): Promise<TeamSummaryDto> {
    return this.teamsService.update(user.organizationId, id, dto);
  }

  @Delete(":id")
  @HttpCode(204)
  @RequirePermissions("teams:write")
  @ApiOperation({ summary: "Delete a team" })
  @ApiResponse({ status: 204 })
  async remove(@CurrentUser() user: RequestUser, @Param("id") id: string): Promise<void> {
    await this.teamsService.remove(user.organizationId, id);
  }

  @Get(":id/members")
  @RequirePermissions("teams:read")
  @ApiOperation({ summary: "List team members" })
  @ApiResponse({ status: 200, type: [TeamMemberSummaryDto] })
  listMembers(
    @CurrentUser() user: RequestUser,
    @Param("id") id: string,
  ): Promise<TeamMemberSummaryDto[]> {
    return this.teamsService.listMembers(user.organizationId, id);
  }

  @Post(":id/members")
  @RequirePermissions("teams:write")
  @ApiOperation({ summary: "Add a member to a team" })
  @ApiResponse({ status: 201, type: TeamMemberSummaryDto })
  addMember(
    @CurrentUser() user: RequestUser,
    @Param("id") id: string,
    @Body() dto: AddTeamMemberDto,
  ): Promise<TeamMemberSummaryDto> {
    return this.teamsService.addMember(user.organizationId, id, dto);
  }

  @Delete(":id/members/:userId")
  @HttpCode(204)
  @RequirePermissions("teams:write")
  @ApiOperation({ summary: "Remove a member from a team" })
  @ApiResponse({ status: 204 })
  async removeMember(
    @CurrentUser() user: RequestUser,
    @Param("id") id: string,
    @Param("userId") userId: string,
  ): Promise<void> {
    await this.teamsService.removeMember(user.organizationId, id, userId);
  }
}
