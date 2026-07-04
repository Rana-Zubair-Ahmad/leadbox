import { PasswordService } from "../../src/modules/auth/services/password.service";

describe("PasswordService", () => {
  const service = new PasswordService();

  it("hashes and verifies passwords", async () => {
    const hash = await service.hash("Password123!");
    expect(hash).not.toBe("Password123!");
    expect(await service.compare("Password123!", hash)).toBe(true);
    expect(await service.compare("WrongPassword!", hash)).toBe(false);
  });
});
