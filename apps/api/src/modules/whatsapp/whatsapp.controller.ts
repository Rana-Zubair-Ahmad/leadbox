import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Param,
  Post,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger";
import { ConfigService } from "@nestjs/config";
import { RequestUser } from "@leadbox/shared";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { RequirePermissions } from "../../common/decorators/require-permissions.decorator";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { PermissionsGuard } from "../../common/guards/permissions.guard";
import { TenantGuard } from "../../common/guards/tenant.guard";
import {
  SendWhatsAppMessageDto,
  SimulateInboundDto,
  WhatsAppConversationSummaryDto,
  WhatsAppMessageSummaryDto,
} from "./dto/whatsapp.dto";
import { WhatsAppService } from "./whatsapp.service";

@ApiTags("WhatsApp")
@Controller("whatsapp")
export class WhatsAppController {
  constructor(
    private readonly whatsappService: WhatsAppService,
    private readonly config: ConfigService,
  ) {}

  @Get("conversations")
  @UseGuards(JwtAuthGuard, TenantGuard, PermissionsGuard)
  @RequirePermissions("leads:read")
  @ApiBearerAuth()
  @ApiOperation({ summary: "List WhatsApp conversations" })
  @ApiResponse({ status: 200, type: [WhatsAppConversationSummaryDto] })
  listConversations(@CurrentUser() user: RequestUser): Promise<WhatsAppConversationSummaryDto[]> {
    return this.whatsappService.listConversations(user.organizationId);
  }

  @Get("conversations/:leadId/messages")
  @UseGuards(JwtAuthGuard, TenantGuard, PermissionsGuard)
  @RequirePermissions("leads:read")
  @ApiBearerAuth()
  @ApiOperation({ summary: "List messages for a lead conversation" })
  @ApiResponse({ status: 200, type: [WhatsAppMessageSummaryDto] })
  listMessages(
    @CurrentUser() user: RequestUser,
    @Param("leadId") leadId: string,
  ): Promise<WhatsAppMessageSummaryDto[]> {
    return this.whatsappService.listMessages(user.organizationId, leadId);
  }

  @Post("messages")
  @UseGuards(JwtAuthGuard, TenantGuard, PermissionsGuard)
  @RequirePermissions("leads:write")
  @ApiBearerAuth()
  @ApiOperation({ summary: "Send a WhatsApp message to a lead" })
  @ApiResponse({ status: 201, type: WhatsAppMessageSummaryDto })
  sendMessage(
    @CurrentUser() user: RequestUser,
    @Body() dto: SendWhatsAppMessageDto,
  ): Promise<WhatsAppMessageSummaryDto> {
    return this.whatsappService.sendMessage(user.organizationId, user.sub, dto);
  }

  @Post("dev/simulate-inbound")
  @UseGuards(JwtAuthGuard, TenantGuard, PermissionsGuard)
  @RequirePermissions("integrations:write")
  @ApiBearerAuth()
  @ApiOperation({ summary: "Simulate an inbound WhatsApp message (development)" })
  @ApiResponse({ status: 201, type: WhatsAppMessageSummaryDto })
  simulateInbound(
    @CurrentUser() user: RequestUser,
    @Body() dto: SimulateInboundDto,
  ): Promise<WhatsAppMessageSummaryDto> {
    if (this.config.get<string>("NODE_ENV") === "production") {
      throw new ForbiddenException("Simulation is disabled in production");
    }
    return this.whatsappService.simulateInbound(
      user.organizationId,
      dto.from,
      dto.body,
      dto.contactName,
    );
  }
}
