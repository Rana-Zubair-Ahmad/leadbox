import { BadRequestException } from "@nestjs/common";
import { UsersService } from "../../src/modules/users/users.service";
import { UserStatus } from "@leadbox/shared";

describe("UsersService", () => {
  const userModel = {
    findOne: jest.fn(),
    find: jest.fn(),
    create: jest.fn(),
    countDocuments: jest.fn(),
  };
  const roleModel = { findOne: jest.fn(), find: jest.fn(), findById: jest.fn() };
  const orgModel = { findById: jest.fn() };
  const subscriptionModel = { findOne: jest.fn() };
  const tokenService = { createInvitationToken: jest.fn().mockResolvedValue("invite-token") };
  const emailService = { sendInvitationEmail: jest.fn() };

  const service = new UsersService(
    userModel as never,
    roleModel as never,
    orgModel as never,
    subscriptionModel as never,
    tokenService as never,
    emailService as never,
  );

  beforeEach(() => jest.clearAllMocks());

  it("rejects invite when seat limit is reached", async () => {
    orgModel.findById.mockResolvedValue({ _id: "org-1", name: "Acme" });
    userModel.findOne.mockResolvedValue(null);
    subscriptionModel.findOne.mockResolvedValue({ seats: 2 });
    userModel.countDocuments.mockResolvedValue(2);

    await expect(
      service.invite(
        "org-1",
        { email: "new@acme.com", firstName: "New", lastName: "User", roleId: "role-1" },
        "admin@acme.com",
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it("creates invited user when seats are available", async () => {
    orgModel.findById.mockResolvedValue({ _id: "org-1", name: "Acme" });
    userModel.findOne.mockResolvedValue(null);
    subscriptionModel.findOne.mockResolvedValue({ seats: 5 });
    userModel.countDocuments.mockResolvedValue(1);
    roleModel.findOne.mockResolvedValue({ _id: "role-1", name: "Member" });
    userModel.create.mockResolvedValue({
      _id: "user-1",
      email: "new@acme.com",
      firstName: "New",
      lastName: "User",
      roleId: "role-1",
      status: UserStatus.INVITED,
      teamIds: [],
      createdAt: new Date(),
    });

    const result = await service.invite(
      "org-1",
      { email: "new@acme.com", firstName: "New", lastName: "User", roleId: "role-1" },
      "admin@acme.com",
    );

    expect(result.user.email).toBe("new@acme.com");
    expect(emailService.sendInvitationEmail).toHaveBeenCalled();
  });
});
