import { ApiProperty, ApiPropertyOptional, PartialType } from "@nestjs/swagger";
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  Min,
  MinLength,
} from "class-validator";
import { Type } from "class-transformer";
import { TemplateType } from "@leadbox/shared";

export class CreateTemplateDto {
  @ApiProperty() @IsString() @MinLength(1) name!: string;
  @ApiProperty({ enum: TemplateType }) @IsEnum(TemplateType) type!: TemplateType;
  @ApiPropertyOptional() @IsOptional() @IsString() subject?: string;
  @ApiProperty() @IsString() @MinLength(1) body!: string;
  @ApiPropertyOptional({ type: [String] }) @IsOptional() @IsArray() @IsString({ each: true })
  variables?: string[];
  @ApiPropertyOptional() @IsOptional() @IsString() language?: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() isApproved?: boolean;
}

export class UpdateTemplateDto extends PartialType(CreateTemplateDto) {}

export class TemplateListQueryDto {
  @ApiPropertyOptional({ enum: TemplateType }) @IsOptional() @IsEnum(TemplateType) type?: TemplateType;
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() @Min(1) page?: number;
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() @Min(1) limit?: number;
}

export class RenderTemplateDto {
  @ApiProperty({ description: "Variable map e.g. { name: 'Ahmed' }" })
  @IsObject()
  variables!: Record<string, string>;
}

export class TemplateSummaryDto {
  @ApiProperty() id!: string;
  @ApiProperty() name!: string;
  @ApiProperty() type!: string;
  @ApiPropertyOptional() subject?: string;
  @ApiProperty() body!: string;
  @ApiProperty({ type: [String] }) variables!: string[];
  @ApiProperty() isApproved!: boolean;
  @ApiProperty() language!: string;
  @ApiProperty() createdAt!: string;
}
