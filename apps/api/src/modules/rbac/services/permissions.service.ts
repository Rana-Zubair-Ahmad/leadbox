import { Injectable, NotFoundException } from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { Model } from "mongoose";
import {
  PermissionKey,
  PermissionSummary,
  RequestUser,
  SYSTEM_PERMISSIONS,
} from "@leadbox/shared";
import { Permission } from "../../../database/schemas/permission.schema";
import { Role, RoleDocument } from "../../../database/schemas/role.schema";

export interface ResolvedRole {
  id: string;
  slug: string;
  name: string;
  permissionKeys: PermissionKey[];
  isSystem: boolean;
}

@Injectable()
export class PermissionsService {
  constructor(
    @InjectModel(Permission.name) private readonly permissionModel: Model<Permission>,
    @InjectModel(Role.name) private readonly roleModel: Model<Role>,
  ) {}

  async listCatalog(): Promise<PermissionSummary[]> {
    const permissions = await this.permissionModel.find().sort({ resource: 1, action: 1 }).lean();
    return permissions.map((permission) => ({
      key: permission.key as PermissionKey,
      resource: permission.resource,
      action: permission.action,
      description: permission.description,
    }));
  }

  async resolveRole(roleId: string, organizationId: string): Promise<ResolvedRole> {
    const role = await this.roleModel
      .findOne({ _id: roleId, organizationId })
      .lean<RoleDocument>();

    if (!role) {
      throw new NotFoundException("Role not found");
    }

    return {
      id: role._id.toString(),
      slug: role.slug,
      name: role.name,
      permissionKeys: role.permissionKeys as PermissionKey[],
      isSystem: role.isSystem,
    };
  }

  async enrichRequestUser(payload: {
    sub: string;
    email: string;
    organizationId: string;
    roleId: string;
  }): Promise<RequestUser> {
    const role = await this.resolveRole(payload.roleId, payload.organizationId);

    return {
      sub: payload.sub,
      email: payload.email,
      organizationId: payload.organizationId,
      roleId: payload.roleId,
      roleSlug: role.slug,
      roleName: role.name,
      permissions: role.permissionKeys,
    };
  }

  /** Ensures the global permission catalog exists (idempotent). */
  async ensureCatalogSeeded(): Promise<void> {
    for (const key of SYSTEM_PERMISSIONS) {
      const [resource, action] = key.split(":");
      await this.permissionModel.updateOne(
        { key },
        {
          $setOnInsert: {
            key,
            resource,
            action,
            description: `${action} ${resource}`,
          },
        },
        { upsert: true },
      );
    }
  }
}
