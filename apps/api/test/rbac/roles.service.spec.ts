import { BadRequestException, ConflictException } from "@nestjs/common";
import { RolesService } from "../../src/modules/rbac/services/roles.service";

describe("RolesService", () => {
  const roleModel = {
    findOne: jest.fn(),
    findOneAndUpdate: jest.fn(),
    create: jest.fn(),
    find: jest.fn(),
  };
  const userModel = {
    countDocuments: jest.fn(),
  };

  const service = new RolesService(roleModel as never, userModel as never);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("rejects invalid permission keys on create", async () => {
    roleModel.findOne.mockResolvedValue(null);

    await expect(
      service.create("org-1", {
        name: "Custom",
        permissionKeys: ["invalid:permission" as never],
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it("rejects reserved system slugs for custom roles", async () => {
    roleModel.findOne.mockResolvedValue(null);

    await expect(
      service.create("org-1", {
        name: "Fake Admin",
        slug: "admin",
        permissionKeys: ["roles:read"],
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it("prevents deleting roles assigned to users", async () => {
    const roleId = "507f1f77bcf86cd799439011";
    roleModel.findOne.mockResolvedValue({
      _id: roleId,
      organizationId: "org-1",
      isSystem: false,
      deleteOne: jest.fn(),
    });
    userModel.countDocuments.mockResolvedValue(2);

    await expect(service.remove("507f1f77bcf86cd799439012", roleId)).rejects.toThrow(
      BadRequestException,
    );
  });

  it("prevents duplicate slug conflicts", async () => {
    roleModel.findOne.mockResolvedValue({ _id: "existing" });

    await expect(
      service.create("org-1", {
        name: "Sales",
        slug: "sales",
        permissionKeys: ["leads:read"],
      }),
    ).rejects.toThrow(ConflictException);
  });
});
