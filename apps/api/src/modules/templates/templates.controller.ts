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
import { TemplatesService } from "./templates.service";
import {
  CreateTemplateDto,
  RenderTemplateDto,
  TemplateListQueryDto,
  TemplateSummaryDto,
  UpdateTemplateDto,
} from "./dto/template.dto";

@ApiTags("Templates")
@Controller("templates")
@UseGuards(JwtAuthGuard, TenantGuard, PermissionsGuard)
@ApiBearerAuth()
export class TemplatesController {
  constructor(private readonly templatesService: TemplatesService) {}

  @Get()
  @RequirePermissions("templates:read")
  @ApiOperation({ summary: "List message templates" })
  list(@CurrentUser() user: RequestUser, @Query() query: TemplateListQueryDto) {
    return this.templatesService.list(user.organizationId, query);
  }

  @Post()
  @RequirePermissions("templates:write")
  @ApiOperation({ summary: "Create a message template" })
  @ApiResponse({ status: 201, type: TemplateSummaryDto })
  create(@CurrentUser() user: RequestUser, @Body() dto: CreateTemplateDto) {
    return this.templatesService.create(user.organizationId, dto);
  }

  @Get(":id")
  @RequirePermissions("templates:read")
  @ApiOperation({ summary: "Get a template" })
  get(@CurrentUser() user: RequestUser, @Param("id") id: string) {
    return this.templatesService.getById(user.organizationId, id);
  }

  @Patch(":id")
  @RequirePermissions("templates:write")
  @ApiOperation({ summary: "Update a template" })
  update(
    @CurrentUser() user: RequestUser,
    @Param("id") id: string,
    @Body() dto: UpdateTemplateDto,
  ) {
    return this.templatesService.update(user.organizationId, id, dto);
  }

  @Delete(":id")
  @HttpCode(204)
  @RequirePermissions("templates:write")
  @ApiOperation({ summary: "Soft-delete a template" })
  async remove(@CurrentUser() user: RequestUser, @Param("id") id: string) {
    await this.templatesService.remove(user.organizationId, id);
  }

  @Post(":id/render")
  @RequirePermissions("templates:read")
  @ApiOperation({ summary: "Render template body with variables" })
  async render(
    @CurrentUser() user: RequestUser,
    @Param("id") id: string,
    @Body() dto: RenderTemplateDto,
  ) {
    const template = await this.templatesService.getById(user.organizationId, id);
    return {
      body: this.templatesService.render(template.body, dto.variables ?? {}),
      subject: template.subject
        ? this.templatesService.render(template.subject, dto.variables ?? {})
        : undefined,
    };
  }
}
