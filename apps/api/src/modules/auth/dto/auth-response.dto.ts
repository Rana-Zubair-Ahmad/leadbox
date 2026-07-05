import { ApiProperty } from "@nestjs/swagger";
import { AuthResponse, AuthTokens, AuthUser } from "@leadbox/shared";

export class AuthUserDto implements AuthUser {
  @ApiProperty() id!: string;
  @ApiProperty() email!: string;
  @ApiProperty() firstName!: string;
  @ApiProperty() lastName!: string;
  @ApiProperty() organizationId!: string;
  @ApiProperty() organizationName!: string;
  @ApiProperty() organizationSlug!: string;
  @ApiProperty() roleId!: string;
  @ApiProperty() roleSlug!: string;
  @ApiProperty() roleName!: string;
  @ApiProperty({ type: [String] }) permissions!: AuthUser["permissions"];
  @ApiProperty() status!: AuthUser["status"];
  @ApiProperty() emailVerified!: boolean;
}

export class AuthTokensDto implements AuthTokens {
  @ApiProperty() accessToken!: string;
  @ApiProperty() expiresIn!: number;
}

export class AuthResponseDto implements AuthResponse {
  @ApiProperty({ type: AuthUserDto }) user!: AuthUserDto;
  @ApiProperty({ type: AuthTokensDto }) tokens!: AuthTokensDto;
}

export class MessageResponseDto {
  @ApiProperty() message!: string;
}
