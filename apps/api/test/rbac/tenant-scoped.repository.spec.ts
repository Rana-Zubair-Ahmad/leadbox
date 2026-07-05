import { Types } from "mongoose";
import { TenantScopedRepository } from "../../src/common/tenant/tenant-scoped.repository";

interface TenantDoc {
  organizationId: Types.ObjectId;
  name: string;
}

describe("TenantScopedRepository", () => {
  const organizationId = new Types.ObjectId().toString();
  const model = {
    find: jest.fn(),
    findOne: jest.fn(),
    create: jest.fn(),
    updateOne: jest.fn(),
    deleteOne: jest.fn(),
  };

  const repo = new TenantScopedRepository<TenantDoc>(model as never, organizationId);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("injects organizationId into find filters", () => {
    repo.find({ name: "Acme" });
    expect(model.find).toHaveBeenCalledWith({
      name: "Acme",
      organizationId: new Types.ObjectId(organizationId),
    });
  });

  it("scopes findById to the tenant", () => {
    const id = new Types.ObjectId().toString();
    repo.findById(id);
    expect(model.findOne).toHaveBeenCalledWith({
      _id: new Types.ObjectId(id),
      organizationId: new Types.ObjectId(organizationId),
    });
  });

  it("rejects cross-tenant document access", () => {
    const otherOrgId = new Types.ObjectId();
    expect(() =>
      repo.assertTenant({ organizationId: otherOrgId, name: "Other" }),
    ).toThrow("Cross-tenant access denied");
  });
});
