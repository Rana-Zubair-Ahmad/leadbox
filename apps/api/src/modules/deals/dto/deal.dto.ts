import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Type } from "class-transformer";
import {
  IsEnum,
  IsInt,
  IsISO8601,
  IsMongoId,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from "class-validator";
import {
  DealListResponse,
  DealMetrics,
  DealStatus,
  DealSummary,
} from "@leadbox/shared";

export class DealListQueryDto {
  @ApiPropertyOptional() @IsOptional() @IsEnum(DealStatus) status?: DealStatus;
  @ApiPropertyOptional() @IsOptional() @IsMongoId() stageId?: string;
  @ApiPropertyOptional() @IsOptional() @IsMongoId() pipelineId?: string;
  @ApiPropertyOptional() @IsOptional() @IsMongoId() customerId?: string;
  @ApiPropertyOptional() @IsOptional() @IsMongoId() assignedTo?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() search?: string;
  @ApiPropertyOptional({ default: 1 }) @IsOptional() @Type(() => Number) @IsInt() @Min(1) page?: number;
  @ApiPropertyOptional({ default: 50 }) @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) limit?: number;
}

export class CreateDealDto {
  @ApiProperty() @IsMongoId() customerId!: string;
  @ApiProperty() @IsMongoId() pipelineId!: string;
  @ApiProperty() @IsMongoId() stageId!: string;
  @ApiProperty() @IsString() @MinLength(1) @MaxLength(200) title!: string;
  @ApiProperty() @Min(0) value!: number;
  @ApiPropertyOptional() @IsOptional() @IsMongoId() leadId?: string;
  @ApiPropertyOptional() @IsOptional() @IsMongoId() assignedTo?: string;
  @ApiPropertyOptional() @IsOptional() @IsISO8601() expectedCloseDate?: string;
}

export class UpdateDealDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @MinLength(1) title?: string;
  @ApiPropertyOptional() @IsOptional() @Min(0) value?: number;
  @ApiPropertyOptional() @IsOptional() @IsMongoId() assignedTo?: string;
  @ApiPropertyOptional() @IsOptional() @IsISO8601() expectedCloseDate?: string;
}

export class MoveDealStageDto {
  @ApiProperty() @IsMongoId() stageId!: string;
}

export class LoseDealDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(500) lostReason?: string;
}

export class DealSummaryDto implements DealSummary {
  @ApiProperty() id!: string;
  @ApiProperty() customerId!: string;
  @ApiPropertyOptional() customerName?: string;
  @ApiPropertyOptional() leadId?: string;
  @ApiProperty() pipelineId!: string;
  @ApiProperty() stageId!: string;
  @ApiProperty() title!: string;
  @ApiProperty() value!: number;
  @ApiProperty() currency!: string;
  @ApiProperty() status!: DealStatus;
  @ApiProperty() probability!: number;
  @ApiPropertyOptional() assignedTo?: string;
  @ApiPropertyOptional() assignedToName?: string;
  @ApiPropertyOptional() expectedCloseDate?: string;
  @ApiPropertyOptional() closedAt?: string;
  @ApiPropertyOptional() lostReason?: string;
  @ApiProperty() createdAt!: string;
}

export class DealListResponseDto implements DealListResponse {
  @ApiProperty({ type: [DealSummaryDto] }) items!: DealSummaryDto[];
  @ApiProperty() total!: number;
  @ApiProperty() page!: number;
  @ApiProperty() limit!: number;
}

export class DealMetricsDto implements DealMetrics {
  @ApiProperty() totalDeals!: number;
  @ApiProperty() openPipeline!: number;
  @ApiProperty() wonThisMonth!: number;
  @ApiProperty() openValue!: number;
}
