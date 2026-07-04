import { Test, TestingModule } from "@nestjs/testing";
import { UnauthorizedException } from "@nestjs/common";
import { AuthController } from "../../src/modules/auth/auth.controller";
import { AuthService } from "../../src/modules/auth/auth.service";
import { TokenService } from "../../src/modules/auth/services/token.service";
import { ConfigService } from "@nestjs/config";

describe("AuthController", () => {
  let controller: AuthController;

  const mockAuthService = {
    register: jest.fn(),
    login: jest.fn(),
    refresh: jest.fn(),
    logout: jest.fn(),
    getProfile: jest.fn(),
    forgotPassword: jest.fn(),
    resetPassword: jest.fn(),
    verifyEmail: jest.fn(),
  };

  const mockTokenService = {
    getRefreshCookieName: jest.fn().mockReturnValue("leadbox_refresh_token"),
    getRefreshMaxAgeMs: jest.fn().mockReturnValue(604800000),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        { provide: AuthService, useValue: mockAuthService },
        { provide: TokenService, useValue: mockTokenService },
        { provide: ConfigService, useValue: { get: jest.fn().mockReturnValue("development") } },
      ],
    }).compile();

    controller = module.get(AuthController);
    jest.clearAllMocks();
  });

  it("login returns auth response and sets refresh cookie", async () => {
    const authResponse = {
      user: { id: "1", email: "test@example.com" },
      tokens: { accessToken: "access", expiresIn: 900 },
    };

    mockAuthService.login.mockResolvedValue({
      response: authResponse,
      refreshToken: "refresh-token",
    });

    const res = {
      cookie: jest.fn(),
      clearCookie: jest.fn(),
    };

    const result = await controller.login(
      { email: "test@example.com", password: "Password123!" },
      res as never,
    );

    expect(result).toEqual(authResponse);
    expect(res.cookie).toHaveBeenCalledWith(
      "leadbox_refresh_token",
      "refresh-token",
      expect.objectContaining({ httpOnly: true }),
    );
  });

  it("refresh throws when cookie is missing", async () => {
    mockAuthService.refresh.mockRejectedValue(new UnauthorizedException());

    await expect(
      controller.refresh({ cookies: {} } as never, { cookie: jest.fn() } as never),
    ).rejects.toThrow(UnauthorizedException);
  });
});
