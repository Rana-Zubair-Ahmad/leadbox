import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { Model } from "mongoose";
import {
  DEFAULT_ORG_ROLES,
  PermissionKey,
  RoleSummary,
  SYSTEM_ROLE_SLUGS,
  isValidPermissionKey,
} from "@leadbox/shared";
import { Role, RoleDocument } from "../../../database/schemas/role.schema";
import { User } from "../../../database/schemas/user.schema";
import { TenantScopedRepository } from "../../../common/tenant/tenant-scoped.repository";
import { CreateRoleDto, UpdateRoleDto } from "../dto/role.dto";

/** Slugify role names for unique URL-safe identifiers within an org. */
function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

@Injectable()
export class RolesService {
  constructor(
    @InjectModel(Role.name) private readonly roleModel: Model<Role>,
    @InjectModel(User.name) private readonly userModel: Model<User>,
  ) {}

  async seedDefaultRoles(organizationId: string): Promise<RoleDocument> {
    let adminRole: RoleDocument | null = null;

    for (const template of DEFAULT_ORG_ROLES) {
      const role = await this.roleModel.findOneAndUpdate(
        { organizationId, slug: template.slug },
        {
          $setOnInsert: {
            organizationId,
            name: template.name,
            slug: template.slug,
            description: template.description,
            permissionKeys: [...template.permissionKeys],
            isSystem: template.isSystem,
          },
        },
        { upsert: true, new: true },
      );

      if (template.slug === SYSTEM_ROLE_SLUGS.ADMIN) {
        adminRole = role;
      }
    }

    if (!adminRole) {
      throw new Error("Failed to seed admin role");
    }

    return adminRole;
  }

  async list(organizationId: string): Promise<RoleSummary[]> {
    const repo = new TenantScopedRepository(this.roleModel, organizationId);
    const roles = await repo.find().sort({ isSystem: -1, name: 1 }).lean<RoleDocument[]>();
    return roles.map(toRoleSummary);
  }

  async getById(organizationId: string, roleId: string): Promise<RoleSummary> {
    const repo = new TenantScopedRepository(this.roleModel, organizationId);
    const role = await repo.findById(roleId).lean<RoleDocument>();
    if (!role) {
      throw new NotFoundException("Role not found");
    }
    return toRoleSummary(role);
  }

  async create(organizationId: string, dto: CreateRoleDto): Promise<RoleSummary> {
    const slug = dto.slug?.trim().toLowerCase() || slugify(dto.name);
    this.assertCustomSlug(slug);
    this.validatePermissionKeys(dto.permissionKeys);

    const existing = await this.roleModel.findOne({ organizationId, slug });
    if (existing) {
      throw new ConflictException("A role with this slug already exists");
    }

    const role = await this.roleModel.create({
      organizationId,
      name: dto.name.trim(),
      slug,
      description: dto.description?.trim(),
      permissionKeys: dto.permissionKeys,
      isSystem: false,
    });

    return toRoleSummary(role);
  }

  async update(
    organizationId: string,
    roleId: string,
    dto: UpdateRoleDto,
  ): Promise<RoleSummary> {
    const repo = new TenantScopedRepository(this.roleModel, organizationId);
    const role = await repo.findById(roleId);
    if (!role) {
      throw new NotFoundException("Role not found");
    }

    if (role.isSystem && (dto.permissionKeys || dto.slug)) {
      throw new BadRequestException("System roles cannot change slug or permissions");
    }

    if (dto.slug) {
      const slug = dto.slug.trim().toLowerCase();
      this.assertCustomSlug(slug);
      const duplicate = await this.roleModel.findOne({
        organizationId,
        slug,
        _id: { $ne: role._id },
      });
      if (duplicate) {
        throw new ConflictException("A role with this slug already exists");
      }
      role.slug = slug;
    }

    if (dto.name) role.name = dto.name.trim();
    if (dto.description !== undefined) role.description = dto.description?.trim();
    if (dto.permissionKeys) {
      this.validatePermissionKeys(dto.permissionKeys);
      role.permissionKeys = dto.permissionKeys;
    }

    await role.save();
    return toRoleSummary(role);
  }

  async remove(organizationId: string, roleId: string): Promise<void> {
    const repo = new TenantScopedRepository(this.roleModel, organizationId);
    const role = await repo.findById(roleId);
    if (!role) {
      throw new NotFoundException("Role not found");
    }

    if (role.isSystem) {
      throw new BadRequestException("System roles cannot be deleted");
    }

    const usersWithRole = await this.userModel.countDocuments({
      organizationId,
      roleId: role._id,
    });

    if (usersWithRole > 0) {
      throw new BadRequestException("Cannot delete a role assigned to users");
    }

    await role.deleteOne();
  }

  private validatePermissionKeys(keys: string[]): asserts keys is PermissionKey[] {
    const invalid = keys.filter((key) => !isValidPermissionKey(key));
    if (invalid.length > 0) {
      throw new BadRequestException(`Invalid permission keys: ${invalid.join(", ")}`);
    }
  }

  private assertCustomSlug(slug: string) {
    const reserved = Object.values(SYSTEM_ROLE_SLUGS);
    if (reserved.includes(slug as (typeof reserved)[number])) {
      throw new BadRequestException("This slug is reserved for system roles");
    }
  }
}

function toRoleSummary(role: RoleDocument): RoleSummary {
  return {
    id: role._id.toString(),
    name: role.name,
    slug: role.slug,
    description: role.description,
    permissionKeys: role.permissionKeys as PermissionKey[],
    isSystem: role.isSystem,
  };
}
