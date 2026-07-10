import { NotFoundException } from "@nestjs/common";
import { CustomersService } from "../../src/modules/customers/customers.service";

const ORG_ID = "507f1f77bcf86cd799439011";
const CUSTOMER_ID = "507f1f77bcf86cd799439012";

describe("CustomersService", () => {
  const customerModel = {
    find: jest.fn(),
    findOne: jest.fn(),
    countDocuments: jest.fn(),
    create: jest.fn(),
    updateOne: jest.fn(),
  };
  const contactModel = {
    find: jest.fn(),
    findOne: jest.fn(),
    create: jest.fn(),
    updateMany: jest.fn(),
    aggregate: jest.fn(),
  };
  const userModel = { find: jest.fn() };

  const service = new CustomersService(
    customerModel as never,
    contactModel as never,
    userModel as never,
  );

  beforeEach(() => jest.clearAllMocks());

  it("creates a customer", async () => {
    customerModel.create.mockResolvedValue({
      _id: CUSTOMER_ID,
      name: "Acme Corp",
      organizationId: ORG_ID,
      lifetimeValue: 0,
      currency: "USD",
      tags: [],
    });
    customerModel.findOne.mockReturnValue({
      lean: jest.fn().mockResolvedValue({
        _id: CUSTOMER_ID,
        name: "Acme Corp",
        organizationId: ORG_ID,
        lifetimeValue: 0,
        currency: "USD",
        tags: [],
      }),
    });
    contactModel.aggregate.mockResolvedValue([]);
    userModel.find.mockReturnValue({ lean: jest.fn().mockResolvedValue([]) });

    const result = await service.create(ORG_ID, { name: "Acme Corp" });
    expect(result.name).toBe("Acme Corp");
    expect(customerModel.create).toHaveBeenCalledWith(
      expect.objectContaining({ organizationId: ORG_ID, name: "Acme Corp" }),
    );
  });

  it("throws when customer not found", async () => {
    customerModel.findOne.mockReturnValue({
      lean: jest.fn().mockResolvedValue(null),
    });

    await expect(service.getById(ORG_ID, CUSTOMER_ID)).rejects.toBeInstanceOf(NotFoundException);
  });
});
