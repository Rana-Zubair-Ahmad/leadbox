import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsEmail, IsEnum, IsMongoId, IsOptional, IsString, MinLength } from "class-validator";
import { UserStatus, UserSummary } from "@leadbox/shared";

export class InviteUserDto {
  @ApiProperty({ example: "sara@acme.com" })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: "Sara" })
  @IsString()
  @MinLength(2)
  firstName!: string;

  @ApiProperty({ example: "Ali" })
  @IsString()
  lastName!: string;

  @ApiProperty()
  @IsMongoId()
  roleId!: string;
}

export class UpdateUserDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(2)
  firstName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  lastName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsMongoId()
  roleId?: string;

  @ApiPropertyOptional({ enum: UserStatus })
  @IsOptional()
  @IsEnum(UserStatus)
  status?: UserStatus;
}

export class UserSummaryDto implements UserSummary {
  @ApiProperty() id!: string;
  @ApiProperty() email!: string;
  @ApiProperty() firstName!: string;
  @ApiProperty() lastName!: string;
  @ApiProperty() roleId!: string;
  @ApiPropertyOptional() roleName?: string;
  @ApiProperty({ enum: UserStatus }) status!: UserStatus;
  @ApiProperty({ type: [String] }) teamIds!: string[];
  @ApiPropertyOptional() lastLoginAt?: string;
  @ApiProperty() createdAt!: string;
}

export class InviteResponseDto {
  @ApiProperty() user!: UserSummaryDto;
  @ApiProperty() message!: string;
}
