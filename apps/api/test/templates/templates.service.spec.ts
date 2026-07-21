import { NotFoundException } from "@nestjs/common";
import { TemplatesService } from "../../src/modules/templates/templates.service";
import { TemplateType } from "@leadbox/shared";

const ORG_ID = "507f1f77bcf86cd799439011";
const TEMPLATE_ID = "507f1f77bcf86cd799439012";

describe("TemplatesService", () => {
  const templateModel = {
    find: jest.fn(),
    findOne: jest.fn(),
    countDocuments: jest.fn(),
    create: jest.fn(),
    updateOne: jest.fn(),
  };

  const service = new TemplatesService(templateModel as never);

  beforeEach(() => jest.clearAllMocks());

  it("creates a template and extracts variables", async () => {
    templateModel.create.mockResolvedValue({
      _id: TEMPLATE_ID,
      name: "Greeting",
      type: TemplateType.WHATSAPP,
      body: "Hi {{name}}",
      variables: ["name"],
      isApproved: false,
      language: "en",
      createdAt: new Date(),
    });

    const result = await service.create(ORG_ID, {
      name: "Greeting",
      type: TemplateType.WHATSAPP,
      body: "Hi {{name}}",
    });

    expect(result.variables).toContain("name");
    expect(templateModel.create).toHaveBeenCalledWith(
      expect.objectContaining({ variables: ["name"] }),
    );
  });

  it("renders template variables", () => {
    expect(service.render("Hello {{name}}!", { name: "Ahmed" })).toBe("Hello Ahmed!");
  });

  it("throws when template missing", async () => {
    // TenantScopedRepository.findById → findOne({ _id, organizationId }).lean()
    templateModel.findOne.mockReturnValue({
      lean: jest.fn().mockResolvedValue(null),
    });

    await expect(service.getById(ORG_ID, TEMPLATE_ID)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});