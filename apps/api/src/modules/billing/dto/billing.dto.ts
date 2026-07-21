import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsIn, IsInt, IsOptional, IsString, Min } from "class-validator";
import { Type } from "class-transformer";

const PLAN_IDS = ["trial", "starter", "growth", "business"] as const;

export class ChangePlanDto {
  @ApiProperty({ enum: PLAN_IDS })
  @IsString()
  @IsIn([...PLAN_IDS])
  planId!: string;
}

export class UpdateSeatsDto {
  @ApiProperty({ minimum: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  seats!: number;
}

export class InvoiceListQueryDto {
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() @Min(1) page?: number;
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() @Min(1) limit?: number;
}

export class SubscriptionSummaryDto {
  @ApiProperty() id!: string;
  @ApiProperty() planId!: string;
  @ApiProperty() planName!: string;
  @ApiProperty() status!: string;
  @ApiProperty() seats!: number;
  @ApiProperty() seatsUsed!: number;
  @ApiProperty() seatsAvailable!: number;
  @ApiPropertyOptional() trialEndsAt?: string;
  @ApiProperty() currentPeriodStart!: string;
  @ApiProperty() currentPeriodEnd!: string;
  @ApiPropertyOptional() cancelledAt?: string;
  @ApiProperty() isTrialExpired!: boolean;
  @ApiProperty() daysUntilRenewal!: number;
}

export class InvoiceSummaryDto {
  @ApiProperty() id!: string;
  @ApiProperty() invoiceNumber!: string;
  @ApiProperty() amount!: number;
  @ApiProperty() currency!: string;
  @ApiProperty() status!: string;
  @ApiPropertyOptional() dueDate?: string;
  @ApiPropertyOptional() paidAt?: string;
  @ApiProperty() lineItems!: Array<{ description: string; amount: number; quantity: number }>;
  @ApiProperty() createdAt!: string;
}
