import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger";
import { RequestUser } from "@leadbox/shared";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { RequirePermissions } from "../../common/decorators/require-permissions.decorator";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { PermissionsGuard } from "../../common/guards/permissions.guard";
import { TenantGuard } from "../../common/guards/tenant.guard";
import { BillingService } from "./billing.service";
import {
  ChangePlanDto,
  InvoiceListQueryDto,
  InvoiceSummaryDto,
  SubscriptionSummaryDto,
  UpdateSeatsDto,
} from "./dto/billing.dto";

@ApiTags("Billing")
@Controller("billing")
@UseGuards(JwtAuthGuard, TenantGuard, PermissionsGuard)
@ApiBearerAuth()
export class BillingController {
  constructor(private readonly billingService: BillingService) {}

  @Get("plans")
  @RequirePermissions("billing:read")
  @ApiOperation({ summary: "List available billing plans" })
  listPlans() {
    return this.billingService.listPlans();
  }

  @Get("subscription")
  @RequirePermissions("billing:read")
  @ApiOperation({ summary: "Get current organization subscription" })
  @ApiResponse({ status: 200, type: SubscriptionSummaryDto })
  getSubscription(@CurrentUser() user: RequestUser): Promise<SubscriptionSummaryDto> {
    return this.billingService.getSubscription(user.organizationId);
  }

  @Patch("subscription/plan")
  @RequirePermissions("billing:write")
  @ApiOperation({ summary: "Change subscription plan" })
  changePlan(
    @CurrentUser() user: RequestUser,
    @Body() dto: ChangePlanDto,
  ): Promise<SubscriptionSummaryDto> {
    return this.billingService.changePlan(user.organizationId, dto);
  }

  @Patch("subscription/seats")
  @RequirePermissions("billing:write")
  @ApiOperation({ summary: "Update seat count" })
  updateSeats(
    @CurrentUser() user: RequestUser,
    @Body() dto: UpdateSeatsDto,
  ): Promise<SubscriptionSummaryDto> {
    return this.billingService.updateSeats(user.organizationId, dto);
  }

  @Post("subscription/cancel")
  @RequirePermissions("billing:write")
  @ApiOperation({ summary: "Cancel subscription" })
  cancel(@CurrentUser() user: RequestUser): Promise<SubscriptionSummaryDto> {
    return this.billingService.cancel(user.organizationId);
  }

  @Post("subscription/reactivate")
  @RequirePermissions("billing:write")
  @ApiOperation({ summary: "Reactivate cancelled subscription" })
  reactivate(@CurrentUser() user: RequestUser): Promise<SubscriptionSummaryDto> {
    return this.billingService.reactivate(user.organizationId);
  }

  @Get("invoices")
  @RequirePermissions("billing:read")
  @ApiOperation({ summary: "List invoices" })
  listInvoices(
    @CurrentUser() user: RequestUser,
    @Query() query: InvoiceListQueryDto,
  ) {
    return this.billingService.listInvoices(
      user.organizationId,
      query.page ?? 1,
      query.limit ?? 20,
    );
  }

  @Post("invoices/:id/pay")
  @RequirePermissions("billing:write")
  @ApiOperation({ summary: "Mark invoice as paid (dev / manual payment)" })
  @ApiResponse({ status: 200, type: InvoiceSummaryDto })
  payInvoice(
    @CurrentUser() user: RequestUser,
    @Param("id") id: string,
  ): Promise<InvoiceSummaryDto> {
    return this.billingService.markInvoicePaid(user.organizationId, id);
  }
}
