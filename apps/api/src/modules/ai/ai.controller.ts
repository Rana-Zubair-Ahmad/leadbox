import {
  Body,
  Controller,
  HttpCode,
  Param,
  Patch,
  Post,
  UnprocessableEntityException,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { LeadIntent, RequestUser } from "@leadbox/shared";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { RequirePermissions } from "../../common/decorators/require-permissions.decorator";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { PermissionsGuard } from "../../common/guards/permissions.guard";
import { TenantGuard } from "../../common/guards/tenant.guard";
import { UpdateLeadIntentDto } from "./dto/intent.dto";
import { IntentClassificationError } from "./intent/intent.types";
import { LeadScoringService } from "./lead-scoring.service";

@ApiTags("Leads — AI intent")
@Controller("leads/:id")
@UseGuards(JwtAuthGuard, TenantGuard, PermissionsGuard)
@ApiBearerAuth()
export class AiController {
  constructor(private readonly scoring: LeadScoringService) {}

  @Post("score")
  @HttpCode(200)
  @RequirePermissions("leads:write")
  @ApiOperation({ summary: "Score this lead's interest from its WhatsApp conversation now" })
  async score(@CurrentUser() user: RequestUser, @Param("id") id: string): Promise<LeadIntent> {
    try {
      return await this.scoring.scoreLead(user.organizationId, id);
    } catch (err) {
      if (err instanceof IntentClassificationError) {
        // e.g. no customer messages yet, or the model declined — a client-visible, non-server error.
        throw new UnprocessableEntityException(err.message);
      }
      throw err;
    }
  }

  @Patch("intent")
  @RequirePermissions("leads:write")
  @ApiOperation({ summary: "Correct the lead's interest label (agent override)" })
  correct(
    @CurrentUser() user: RequestUser,
    @Param("id") id: string,
    @Body() dto: UpdateLeadIntentDto,
  ): Promise<LeadIntent> {
    return this.scoring.correctIntent(user.organizationId, id, user.sub, dto.label, dto.reason);
  }
}
