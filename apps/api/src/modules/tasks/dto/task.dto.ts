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
  Priority,
  TaskListResponse,
  TaskMetrics,
  TaskStatus,
  TaskSummary,
} from "@leadbox/shared";

export class TaskListQueryDto {
  @ApiPropertyOptional() @IsOptional() @IsEnum(TaskStatus) status?: TaskStatus;
  @ApiPropertyOptional() @IsOptional() @IsMongoId() assignedTo?: string;
  @ApiPropertyOptional() @IsOptional() @IsMongoId() leadId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() search?: string;
  @ApiPropertyOptional() @IsOptional() overdue?: string;
  @ApiPropertyOptional() @IsOptional() open?: string;
  @ApiPropertyOptional({ default: 1 }) @IsOptional() @Type(() => Number) @IsInt() @Min(1) page?: number;
  @ApiPropertyOptional({ default: 50 }) @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) limit?: number;
}

export class CreateTaskDto {
  @ApiProperty() @IsString() @MinLength(1) @MaxLength(200) title!: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(2000) description?: string;
  @ApiPropertyOptional() @IsOptional() @IsMongoId() leadId?: string;
  @ApiPropertyOptional() @IsOptional() @IsMongoId() customerId?: string;
  @ApiPropertyOptional() @IsOptional() @IsMongoId() dealId?: string;
  @ApiProperty() @IsMongoId() assignedTo!: string;
  @ApiPropertyOptional() @IsOptional() @IsEnum(Priority) priority?: Priority;
  @ApiPropertyOptional() @IsOptional() @IsISO8601() dueAt?: string;
}

export class UpdateTaskDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @MinLength(1) title?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() description?: string;
  @ApiPropertyOptional() @IsOptional() @IsMongoId() assignedTo?: string;
  @ApiPropertyOptional() @IsOptional() @IsEnum(Priority) priority?: Priority;
  @ApiPropertyOptional() @IsOptional() @IsEnum(TaskStatus) status?: TaskStatus;
  @ApiPropertyOptional() @IsOptional() @IsISO8601() dueAt?: string;
}

export class TaskSummaryDto implements TaskSummary {
  @ApiProperty() id!: string;
  @ApiProperty() title!: string;
  @ApiPropertyOptional() description?: string;
  @ApiPropertyOptional() leadId?: string;
  @ApiPropertyOptional() customerId?: string;
  @ApiPropertyOptional() dealId?: string;
  @ApiProperty() assignedTo!: string;
  @ApiPropertyOptional() assignedToName?: string;
  @ApiProperty() createdBy!: string;
  @ApiPropertyOptional() createdByName?: string;
  @ApiProperty() status!: TaskStatus;
  @ApiProperty() priority!: Priority;
  @ApiPropertyOptional() dueAt?: string;
  @ApiPropertyOptional() completedAt?: string;
  @ApiProperty() createdAt!: string;
}

export class TaskListResponseDto implements TaskListResponse {
  @ApiProperty({ type: [TaskSummaryDto] }) items!: TaskSummaryDto[];
  @ApiProperty() total!: number;
  @ApiProperty() page!: number;
  @ApiProperty() limit!: number;
}

export class TaskMetricsDto implements TaskMetrics {
  @ApiProperty() openTasks!: number;
  @ApiProperty() overdueTasks!: number;
  @ApiProperty() dueToday!: number;
  @ApiProperty() completedThisWeek!: number;
}
