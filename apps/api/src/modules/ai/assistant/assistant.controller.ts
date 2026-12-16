import { Body, Controller, Get, HttpCode, Post, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { AssistantChatResponse, AssistantStatus, RequestUser } from "@leadbox/shared";
import { CurrentUser } from "../../../common/decorators/current-user.decorator";
import { RequirePermissions } from "../../../common/decorators/require-permissions.decorator";
import { JwtAuthGuard } from "../../../common/guards/jwt-auth.guard";
import { PermissionsGuard } from "../../../common/guards/permissions.guard";
import { TenantGuard } from "../../../common/guards/tenant.guard";
import { AssistantChatDto } from "./assistant.dto";
import { AssistantService } from "./assistant.service";

@ApiTags("AI assistant")
@Controller("assistant")
@UseGuards(JwtAuthGuard, TenantGuard, PermissionsGuard)
@ApiBearerAuth()
export class AssistantController {
  constructor(private readonly assistant: AssistantService) {}

  @Get("status")
  @RequirePermissions("leads:read")
  @ApiOperation({ summary: "Whether the AI assistant is configured" })
  status(): AssistantStatus {
    return this.assistant.status();
  }

  @Post("chat")
  @HttpCode(200)
  @RequirePermissions("leads:read")
  @ApiOperation({
    summary: "Ask the AI assistant to find leads, change a lead's status or create a follow-up task",
    description:
      "Stateless: send the recent text history with the new user message last. The assistant can call " +
      "search_leads (leads:read), update_lead_status (leads:write) and create_follow_up_task (tasks:write), " +
      "each checked against the caller's role. Returns the reply and every action taken.",
  })
  chat(@CurrentUser() user: RequestUser, @Body() dto: AssistantChatDto): Promise<AssistantChatResponse> {
    return this.assistant.chat(user, dto);
  }
}
