import { COLLECTIONS } from "@leadbox/shared";
import { LeadSchema } from "../../src/database/schemas/lead.schema";
import { UserSchema } from "../../src/database/schemas/user.schema";
import { OrganizationSchema } from "../../src/database/schemas/organization.schema";
import { PermissionSchema } from "../../src/database/schemas/permission.schema";
import { ActivitySchema } from "../../src/database/schemas/activity.schema";
import { SCHEMA_REGISTRATIONS } from "../../src/database/schemas";
import { isPathRequired } from "../../src/database/schemas/common/schema.helpers";

describe("LeadBox MongoDB Schemas", () => {
  it("registers all 24 entity schemas", () => {
    expect(SCHEMA_REGISTRATIONS).toHaveLength(24);
  });

  describe("multi-tenancy", () => {
    const tenantSchemas = SCHEMA_REGISTRATIONS.filter(
      ({ name }) => name !== "Organization" && name !== "Permission",
    );

    it.each(tenantSchemas.map(({ name }) => [name]))(
      "%s requires organizationId",
      (modelName) => {
        const registration = SCHEMA_REGISTRATIONS.find((r) => r.name === modelName)!;
        expect(isPathRequired(registration.schema, "organizationId")).toBe(true);
      },
    );

    it("Organization has no organizationId (root tenant)", () => {
      expect(OrganizationSchema.path("organizationId")).toBeUndefined();
    });

    it("Permission is global (no organizationId)", () => {
      expect(PermissionSchema.path("organizationId")).toBeUndefined();
    });
  });

  describe("Lead schema", () => {
    it("uses the leads collection", () => {
      expect(LeadSchema.get("collection")).toBe(COLLECTIONS.LEADS);
    });

    it("has required firstName field", () => {
      expect(isPathRequired(LeadSchema, "firstName")).toBe(true);
    });

    it("has soft-delete field", () => {
      expect(LeadSchema.path("deletedAt")).toBeDefined();
    });

    it("defines text search index", () => {
      const indexes = LeadSchema.indexes().map(([fields]) => fields);
      const textIndex = indexes.find((idx) => idx.firstName === "text");
      expect(textIndex).toBeDefined();
      expect(textIndex!.organizationId).toBe(1);
    });

    it("defines email index scoped to organization", () => {
      const indexes = LeadSchema.indexes().map(([fields]) => fields);
      const emailIndex = indexes.find((idx) => idx.email === 1);
      expect(emailIndex).toBeDefined();
      expect(emailIndex!.organizationId).toBe(1);
    });
  });

  describe("User schema", () => {
    it("has unique compound index on organizationId + email", () => {
      const indexes = UserSchema.indexes();
      const uniqueIndex = indexes.find(
        ([fields, options]) => fields.organizationId === 1 && fields.email === 1 && options?.unique,
      );
      expect(uniqueIndex).toBeDefined();
    });

    it("excludes passwordHash from default queries", () => {
      const path = UserSchema.path("passwordHash") as { options: { select?: boolean } };
      expect(path.options.select).toBe(false);
    });
  });

  describe("immutable collections", () => {
    it("Activity schema disables updatedAt", () => {
      expect(ActivitySchema.path("updatedAt")).toBeUndefined();
    });

    it("Activity has no deletedAt (append-only)", () => {
      expect(ActivitySchema.path("deletedAt")).toBeUndefined();
    });
  });
});
