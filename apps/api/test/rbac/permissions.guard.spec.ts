import { ExecutionContext, ForbiddenException } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { PERMISSIONS_KEY, PERMISSIONS_MODE_KEY } from "@leadbox/shared";
import { PermissionsGuard } from "../../src/common/guards/permissions.guard";

describe("PermissionsGuard", () => {
  const reflector = new Reflector();
  const guard = new PermissionsGuard(reflector);

  const createContext = (user?: { permissions: string[] }) =>
    ({
      switchToHttp: () => ({
        getRequest: () => ({ user }),
      }),
      getHandler: () => ({}),
      getClass: () => ({}),
    }) as ExecutionContext;

  it("allows access when no permissions are required", () => {
    jest.spyOn(reflector, "getAllAndOverride").mockReturnValue(undefined);
    expect(guard.canActivate(createContext({ permissions: [] }))).toBe(true);
  });

  it("allows access when user has all required permissions", () => {
    jest
      .spyOn(reflector, "getAllAndOverride")
      .mockImplementation((key) => {
        if (key === PERMISSIONS_KEY) return ["roles:read", "roles:write"];
        if (key === PERMISSIONS_MODE_KEY) return "all";
        return undefined;
      });

    expect(
      guard.canActivate(
        createContext({ permissions: ["roles:read", "roles:write", "users:read"] }),
      ),
    ).toBe(true);
  });

  it("denies access when user lacks a required permission", () => {
    jest
      .spyOn(reflector, "getAllAndOverride")
      .mockImplementation((key) => {
        if (key === PERMISSIONS_KEY) return ["roles:write"];
        return undefined;
      });

    expect(() => guard.canActivate(createContext({ permissions: ["roles:read"] }))).toThrow(
      ForbiddenException,
    );
  });

  it("allows access when any permission matches in any mode", () => {
    jest
      .spyOn(reflector, "getAllAndOverride")
      .mockImplementation((key) => {
        if (key === PERMISSIONS_KEY) return ["roles:write", "billing:read"];
        if (key === PERMISSIONS_MODE_KEY) return "any";
        return undefined;
      });

    expect(guard.canActivate(createContext({ permissions: ["billing:read"] }))).toBe(true);
  });
});
