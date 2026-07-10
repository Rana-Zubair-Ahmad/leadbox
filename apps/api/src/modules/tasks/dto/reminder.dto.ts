import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Type } from "class-transformer";
import {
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
  ReminderListResponse,
  ReminderStatus,
  ReminderSummary,
} from "@leadbox/shared";

export class ReminderListQueryDto {
  @ApiPropertyOptional() @IsOptional() @IsMongoId() leadId?: string;
  @ApiPropertyOptional({ default: 1 }) @IsOptional() @Type(() => Number) @IsInt() @Min(1) page?: number;
  @ApiPropertyOptional({ default: 50 }) @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) limit?: number;
}

export class CreateReminderDto {
  @ApiProperty() @IsString() @MinLength(1) @MaxLength(200) title!: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(1000) message?: string;
  @ApiProperty() @IsISO8601() remindAt!: string;
  @ApiPropertyOptional() @IsOptional() @IsMongoId() leadId?: string;
  @ApiPropertyOptional() @IsOptional() @IsMongoId() customerId?: string;
  @ApiPropertyOptional() @IsOptional() @IsMongoId() dealId?: string;
  @ApiPropertyOptional() @IsOptional() @IsMongoId() taskId?: string;
  @ApiPropertyOptional() @IsOptional() @IsMongoId() userId?: string;
}

export class ReminderSummaryDto implements ReminderSummary {
  @ApiProperty() id!: string;
  @ApiProperty() userId!: string;
  @ApiPropertyOptional() leadId?: string;
  @ApiPropertyOptional() customerId?: string;
  @ApiPropertyOptional() dealId?: string;
  @ApiPropertyOptional() taskId?: string;
  @ApiProperty() title!: string;
  @ApiPropertyOptional() message?: string;
  @ApiProperty() remindAt!: string;
  @ApiProperty() status!: ReminderStatus;
  @ApiPropertyOptional() sentAt?: string;
  @ApiProperty() createdAt!: string;
}

export class ReminderListResponseDto implements ReminderListResponse {
  @ApiProperty({ type: [ReminderSummaryDto] }) items!: ReminderSummaryDto[];
  @ApiProperty() total!: number;
  @ApiProperty() page!: number;
  @ApiProperty() limit!: number;
}
