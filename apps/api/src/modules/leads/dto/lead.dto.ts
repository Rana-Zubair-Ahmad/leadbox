import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Type } from "class-transformer";
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsMongoId,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from "class-validator";
import {
  ActivitySummary,
  ConvertLeadPayload,
  ConvertLeadResult,
  CustomerSummary,
  ContactSummary,
  LeadListResponse,
  LeadMetrics,
  LeadSource,
  LeadStatus,
  LeadSummary,
  NoteSummary,
  Priority,
} from "@leadbox/shared";
import { ContactSummaryDto, CustomerSummaryDto } from "../../customers/dto/customer.dto";

export class LeadListQueryDto {
  @ApiPropertyOptional() @IsOptional() @IsEnum(LeadStatus) status?: LeadStatus;
  @ApiPropertyOptional() @IsOptional() @IsMongoId() stageId?: string;
  @ApiPropertyOptional() @IsOptional() @IsMongoId() pipelineId?: string;
  @ApiPropertyOptional() @IsOptional() @IsMongoId() assignedTo?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() search?: string;
  @ApiPropertyOptional({ default: 1 }) @IsOptional() @Type(() => Number) @IsInt() @Min(1) page?: number;
  @ApiPropertyOptional({ default: 50 }) @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) limit?: number;
}

export class CreateLeadDto {
  @ApiProperty() @IsString() @MinLength(1) @MaxLength(80) firstName!: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(80) lastName?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() email?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() phone?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() company?: string;
  @ApiPropertyOptional() @IsOptional() @IsEnum(LeadSource) source?: LeadSource;
  @ApiPropertyOptional() @IsOptional() @IsEnum(Priority) priority?: Priority;
  @ApiPropertyOptional() @IsOptional() @IsMongoId() pipelineId?: string;
  @ApiPropertyOptional() @IsOptional() @IsMongoId() stageId?: string;
  @ApiPropertyOptional() @IsOptional() @IsMongoId() assignedTo?: string;
  @ApiPropertyOptional() @IsOptional() @IsMongoId() teamId?: string;
  @ApiPropertyOptional() @IsOptional() @Min(0) value?: number;
}

export class UpdateLeadDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @MinLength(1) firstName?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() lastName?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() email?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() phone?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() company?: string;
  @ApiPropertyOptional() @IsOptional() @IsEnum(LeadSource) source?: LeadSource;
  @ApiPropertyOptional() @IsOptional() @IsEnum(LeadStatus) status?: LeadStatus;
  @ApiPropertyOptional() @IsOptional() @IsEnum(Priority) priority?: Priority;
  @ApiPropertyOptional() @IsOptional() @Min(0) @Max(100) score?: number;
  @ApiPropertyOptional() @IsOptional() @Min(0) value?: number;
}

export class AssignLeadDto {
  @ApiPropertyOptional() @IsOptional() @IsMongoId() assignedTo?: string;
  @ApiPropertyOptional() @IsOptional() @IsMongoId() teamId?: string;
}

export class MoveStageDto {
  @ApiProperty() @IsMongoId() stageId!: string;
}

export class ConvertLeadDto implements ConvertLeadPayload {
  @ApiPropertyOptional() @IsOptional() @IsBoolean() createDeal?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(200) dealTitle?: string;
}

export class CreateNoteDto {
  @ApiProperty() @IsString() @MinLength(1) @MaxLength(5000) content!: string;
  @ApiPropertyOptional() @IsOptional() isPinned?: boolean;
}

export class LeadSummaryDto implements LeadSummary {
  @ApiProperty() id!: string;
  @ApiProperty() firstName!: string;
  @ApiPropertyOptional() lastName?: string;
  @ApiPropertyOptional() email?: string;
  @ApiPropertyOptional() phone?: string;
  @ApiPropertyOptional() company?: string;
  @ApiProperty() source!: LeadSource;
  @ApiProperty() status!: LeadStatus;
  @ApiProperty() priority!: Priority;
  @ApiPropertyOptional() pipelineId?: string;
  @ApiPropertyOptional() stageId?: string;
  @ApiPropertyOptional() assignedTo?: string;
  @ApiPropertyOptional() assignedToName?: string;
  @ApiPropertyOptional() teamId?: string;
  @ApiProperty() score!: number;
  @ApiPropertyOptional() value?: number;
  @ApiProperty() currency!: string;
  @ApiProperty() tags!: LeadSummary["tags"];
  @ApiPropertyOptional() lastContactedAt?: string;
  @ApiPropertyOptional() nextFollowUpAt?: string;
  @ApiPropertyOptional() convertedCustomerId?: string;
  @ApiPropertyOptional() convertedAt?: string;
  @ApiProperty() createdAt!: string;
  @ApiPropertyOptional({ description: "AI / agent interest judgement from the conversation" })
  intent?: LeadSummary["intent"];
}

export class LeadListResponseDto implements LeadListResponse {
  @ApiProperty({ type: [LeadSummaryDto] }) items!: LeadSummaryDto[];
  @ApiProperty() total!: number;
  @ApiProperty() page!: number;
  @ApiProperty() limit!: number;
}

export class LeadMetricsDto implements LeadMetrics {
  @ApiProperty() totalLeads!: number;
  @ApiProperty() openPipeline!: number;
  @ApiProperty() wonThisMonth!: number;
  @ApiProperty() overdueFollowUps!: number;
}

export class ActivitySummaryDto implements ActivitySummary {
  @ApiProperty() id!: string;
  @ApiProperty() type!: string;
  @ApiPropertyOptional() actorId?: string;
  @ApiPropertyOptional() actorName?: string;
  @ApiPropertyOptional() leadId?: string;
  @ApiProperty() metadata!: Record<string, unknown>;
  @ApiProperty() createdAt!: string;
}

export class NoteSummaryDto implements NoteSummary {
  @ApiProperty() id!: string;
  @ApiPropertyOptional() leadId?: string;
  @ApiProperty() authorId!: string;
  @ApiPropertyOptional() authorName?: string;
  @ApiProperty() content!: string;
  @ApiProperty() isPinned!: boolean;
  @ApiProperty() createdAt!: string;
}

export class ConvertLeadResultDto implements ConvertLeadResult {
  @ApiProperty() leadId!: string;
  @ApiProperty({ type: CustomerSummaryDto }) customer!: CustomerSummaryDto;
  @ApiProperty({ type: ContactSummaryDto }) contact!: ContactSummaryDto;
  @ApiPropertyOptional() dealId?: string;
}
