import { Body, Controller, HttpCode, Post, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { LeadExtractionResult, RequestUser } from "@leadbox/shared";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { RequirePermissions } from "../../common/decorators/require-permissions.decorator";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { PermissionsGuard } from "../../common/guards/permissions.guard";
import { TenantGuard } from "../../common/guards/tenant.guard";
import { ExtractLeadDto } from "./dto/extract.dto";
import { LeadExtractionService } from "./lead-extraction.service";

@ApiTags("Leads — AI intent")
@Controller("leads")
@UseGuards(JwtAuthGuard, TenantGuard, PermissionsGuard)
@ApiBearerAuth()
export class LeadExtractionController {
  constructor(private readonly extraction: LeadExtractionService) {}

  @Post("extract")
  @HttpCode(200)
  @RequirePermissions("leads:write")
  @ApiOperation({
    summary: "Extract a lead from a pasted WhatsApp chat",
    description:
      "Returns the customer's name, phone, budget, requirement and hot/warm/cold intent as JSON, " +
      "and saves it as a lead (an existing lead with the same phone is updated). Send save=false to preview.",
  })
  extract(@CurrentUser() user: RequestUser, @Body() dto: ExtractLeadDto): Promise<LeadExtractionResult> {
    return this.extraction.extract(user.organizationId, user.sub, dto);
  }
}
