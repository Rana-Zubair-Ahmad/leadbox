import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Req,
  Res,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger";
import { ConfigService } from "@nestjs/config";
import { Request, Response } from "express";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { JwtPayload, RequestUser } from "@leadbox/shared";
import { AuthService } from "./auth.service";
import {
  ForgotPasswordDto,
  LoginDto,
  RegisterDto,
  ResetPasswordDto,
  VerifyEmailDto,
  AcceptInviteDto,
} from "./dto/auth.dto";
import { AuthResponseDto, AuthUserDto, MessageResponseDto } from "./dto/auth-response.dto";
import { TokenService } from "./services/token.service";

@ApiTags("Auth")
@Controller("auth")
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly tokenService: TokenService,
    private readonly config: ConfigService,
  ) {}

  @Post("register")
  @ApiOperation({ summary: "Register a new organization and admin user" })
  @ApiResponse({ status: 201, type: AuthResponseDto })
  async register(
    @Body() dto: RegisterDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthResponseDto> {
    const { response, refreshToken } = await this.authService.register(dto);
    this.setRefreshCookie(res, refreshToken);
    return response;
  }

  @Post("login")
  @HttpCode(200)
  @ApiOperation({ summary: "Login with email and password" })
  @ApiResponse({ status: 200, type: AuthResponseDto })
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthResponseDto> {
    const { response, refreshToken } = await this.authService.login(dto);
    this.setRefreshCookie(res, refreshToken);
    return response;
  }

  @Post("refresh")
  @HttpCode(200)
  @ApiOperation({ summary: "Refresh access token using httpOnly cookie" })
  @ApiResponse({ status: 200, type: AuthResponseDto })
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthResponseDto> {
    const refreshToken = req.cookies?.[this.tokenService.getRefreshCookieName()];
    const { response, refreshToken: newRefreshToken } = await this.authService.refresh(refreshToken);
    this.setRefreshCookie(res, newRefreshToken);
    return response;
  }

  @Post("logout")
  @HttpCode(200)
  @ApiOperation({ summary: "Logout and revoke refresh token" })
  @ApiResponse({ status: 200, type: MessageResponseDto })
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const refreshToken = req.cookies?.[this.tokenService.getRefreshCookieName()];
    await this.authService.logout(refreshToken);
    this.clearRefreshCookie(res);
    return { message: "Logged out successfully" };
  }

  @Get("me")
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: "Get current authenticated user" })
  @ApiResponse({ status: 200, type: AuthUserDto })
  me(@CurrentUser() user: RequestUser): Promise<AuthUserDto> {
    return this.authService.getProfile(user.sub);
  }

  @Post("forgot-password")
  @HttpCode(200)
  @ApiOperation({ summary: "Request a password reset email" })
  @ApiResponse({ status: 200, type: MessageResponseDto })
  forgotPassword(@Body() dto: ForgotPasswordDto): Promise<MessageResponseDto> {
    return this.authService.forgotPassword(dto);
  }

  @Post("reset-password")
  @HttpCode(200)
  @ApiOperation({ summary: "Reset password with token from email" })
  @ApiResponse({ status: 200, type: MessageResponseDto })
  resetPassword(@Body() dto: ResetPasswordDto): Promise<MessageResponseDto> {
    return this.authService.resetPassword(dto);
  }

  @Post("verify-email")
  @HttpCode(200)
  @ApiOperation({ summary: "Verify email with token from email" })
  @ApiResponse({ status: 200, type: MessageResponseDto })
  verifyEmail(@Body() dto: VerifyEmailDto): Promise<MessageResponseDto> {
    return this.authService.verifyEmail(dto);
  }

  @Post("accept-invite")
  @HttpCode(200)
  @ApiOperation({ summary: "Accept an invitation and set password" })
  @ApiResponse({ status: 200, type: MessageResponseDto })
  acceptInvite(@Body() dto: AcceptInviteDto): Promise<MessageResponseDto> {
    return this.authService.acceptInvite(dto);
  }

  private setRefreshCookie(res: Response, token: string) {
    res.cookie(this.tokenService.getRefreshCookieName(), token, {
      httpOnly: true,
      secure: this.config.get<string>("NODE_ENV") === "production",
      sameSite: "lax",
      maxAge: this.tokenService.getRefreshMaxAgeMs(),
      path: "/api/v1/auth",
    });
  }

  private clearRefreshCookie(res: Response) {
    res.clearCookie(this.tokenService.getRefreshCookieName(), {
      path: "/api/v1/auth",
    });
  }
}
