import {
  Body,
  Controller,
  Delete,
  Get,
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
  ConnectWhatsAppDto,
  WhatsAppIntegrationSummaryDto,
} from "../whatsapp/dto/whatsapp.dto";
import { IntegrationsService } from "./integrations.service";

@ApiTags("Integrations")
@Controller("integrations")
@UseGuards(JwtAuthGuard, TenantGuard, PermissionsGuard)
@ApiBearerAuth()
export class IntegrationsController {
  constructor(private readonly integrationsService: IntegrationsService) {}

  @Get("whatsapp")
  @RequirePermissions("integrations:read")
  @ApiOperation({ summary: "Get WhatsApp connection status" })
  @ApiResponse({ status: 200, type: WhatsAppIntegrationSummaryDto })
  getWhatsApp(@CurrentUser() user: RequestUser): Promise<WhatsAppIntegrationSummaryDto> {
    return this.integrationsService.getWhatsAppStatus(user.organizationId);
  }

  @Post("whatsapp")
  @RequirePermissions("integrations:write")
  @ApiOperation({ summary: "Connect WhatsApp Business API" })
  @ApiResponse({ status: 200, type: WhatsAppIntegrationSummaryDto })
  connectWhatsApp(
    @CurrentUser() user: RequestUser,
    @Body() dto: ConnectWhatsAppDto,
  ): Promise<WhatsAppIntegrationSummaryDto> {
    return this.integrationsService.connectWhatsApp(user.organizationId, dto);
  }

  @Delete("whatsapp")
  @RequirePermissions("integrations:write")
  @ApiOperation({ summary: "Disconnect WhatsApp" })
  @ApiResponse({ status: 200, type: WhatsAppIntegrationSummaryDto })
  disconnectWhatsApp(@CurrentUser() user: RequestUser): Promise<WhatsAppIntegrationSummaryDto> {
    return this.integrationsService.disconnectWhatsApp(user.organizationId);
  }
}
