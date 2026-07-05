import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsEmail, IsOptional, IsString, Matches, MinLength } from "class-validator";

const PASSWORD_RULE = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;

export class RegisterDto {
  @ApiProperty({ example: "Ahmed Khan" })
  @IsString()
  @MinLength(2)
  firstName!: string;

  @ApiProperty({ example: "Khan" })
  @IsString()
  lastName!: string;

  @ApiProperty({ example: "ahmed@acme.com" })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: "Password123!" })
  @IsString()
  @Matches(PASSWORD_RULE, {
    message: "Password must be at least 8 characters with uppercase, lowercase, and a number",
  })
  password!: string;

  @ApiProperty({ example: "Acme Trading Co" })
  @IsString()
  @MinLength(2)
  organizationName!: string;
}

export class LoginDto {
  @ApiProperty({ example: "ahmed@acme.com" })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: "Password123!" })
  @IsString()
  @MinLength(8)
  password!: string;

  @ApiPropertyOptional({ example: "acme-trading-co" })
  @IsOptional()
  @IsString()
  organizationSlug?: string;
}

export class ForgotPasswordDto {
  @ApiProperty({ example: "ahmed@acme.com" })
  @IsEmail()
  email!: string;
}

export class ResetPasswordDto {
  @ApiProperty()
  @IsString()
  token!: string;

  @ApiProperty({ example: "NewPassword123!" })
  @IsString()
  @Matches(PASSWORD_RULE, {
    message: "Password must be at least 8 characters with uppercase, lowercase, and a number",
  })
  password!: string;
}

export class VerifyEmailDto {
  @ApiProperty()
  @IsString()
  token!: string;
}

export class AcceptInviteDto {
  @ApiProperty()
  @IsString()
  token!: string;

  @ApiProperty({ example: "Password123!" })
  @IsString()
  @Matches(PASSWORD_RULE, {
    message: "Password must be at least 8 characters with uppercase, lowercase, and a number",
  })
  password!: string;
}
