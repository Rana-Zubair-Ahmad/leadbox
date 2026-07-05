import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsMongoId, IsOptional, IsString, MaxLength, MinLength } from "class-validator";
import { TeamMemberSummary, TeamSummary } from "@leadbox/shared";

export class CreateTeamDto {
  @ApiProperty({ example: "Sales Team" })
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsMongoId()
  leaderId?: string;
}

export class UpdateTeamDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsMongoId()
  leaderId?: string;
}

export class AddTeamMemberDto {
  @ApiProperty()
  @IsMongoId()
  userId!: string;
}

export class TeamSummaryDto implements TeamSummary {
  @ApiProperty() id!: string;
  @ApiProperty() name!: string;
  @ApiPropertyOptional() description?: string;
  @ApiPropertyOptional() leaderId?: string;
  @ApiProperty() memberCount!: number;
  @ApiProperty() createdAt!: string;
}

export class TeamMemberSummaryDto implements TeamMemberSummary {
  @ApiProperty() userId!: string;
  @ApiProperty() email!: string;
  @ApiProperty() firstName!: string;
  @ApiProperty() lastName!: string;
  @ApiProperty() roleId!: string;
  @ApiProperty() joinedAt!: string;
}
