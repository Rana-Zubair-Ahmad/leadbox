import {
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiOperation, ApiTags } from "@nestjs/swagger";
import { RequestUser } from "@leadbox/shared";
import type { Response } from "express";
import { memoryStorage } from "multer";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { RequirePermissions } from "../../common/decorators/require-permissions.decorator";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { PermissionsGuard } from "../../common/guards/permissions.guard";
import { TenantGuard } from "../../common/guards/tenant.guard";
import { AttachmentsService } from "./attachments.service";

@ApiTags("Attachments")
@Controller("leads/:leadId/attachments")
@UseGuards(JwtAuthGuard, TenantGuard, PermissionsGuard)
@ApiBearerAuth()
export class AttachmentsController {
  constructor(private readonly attachmentsService: AttachmentsService) {}

  @Get()
  @RequirePermissions("leads:read")
  @ApiOperation({ summary: "List lead attachments" })
  list(@CurrentUser() user: RequestUser, @Param("leadId") leadId: string) {
    return this.attachmentsService.listForLead(user.organizationId, leadId);
  }

  @Post()
  @RequirePermissions("leads:write")
  @ApiOperation({ summary: "Upload a file attachment to a lead" })
  @ApiConsumes("multipart/form-data")
  @ApiBody({
    schema: {
      type: "object",
      properties: { file: { type: "string", format: "binary" } },
    },
  })
  @UseInterceptors(
    FileInterceptor("file", {
      storage: memoryStorage(),
      limits: { fileSize: 10 * 1024 * 1024 },
    }),
  )
  upload(
    @CurrentUser() user: RequestUser,
    @Param("leadId") leadId: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return this.attachmentsService.uploadForLead(
      user.organizationId,
      leadId,
      user.sub,
      file,
    );
  }

  @Get("download")
  @RequirePermissions("leads:read")
  @ApiOperation({ summary: "Download an attachment by key" })
  async download(
    @CurrentUser() user: RequestUser,
    @Param("leadId") leadId: string,
    @Query("key") key: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { file, filename, mimeType } = await this.attachmentsService.download(
      user.organizationId,
      leadId,
      key,
    );
    res.set({
      "Content-Type": mimeType,
      "Content-Disposition": `attachment; filename="${filename}"`,
    });
    return file;
  }

  @Delete()
  @HttpCode(204)
  @RequirePermissions("leads:write")
  @ApiOperation({ summary: "Remove an attachment" })
  async remove(
    @CurrentUser() user: RequestUser,
    @Param("leadId") leadId: string,
    @Query("key") key: string,
  ) {
    await this.attachmentsService.remove(user.organizationId, leadId, key);
  }
}
