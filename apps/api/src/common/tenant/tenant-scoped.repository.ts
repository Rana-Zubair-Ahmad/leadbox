import { FilterQuery, Model, Query, Types } from "mongoose";

/** Helpers for tenant-scoped Mongoose queries — always injects organizationId. */
export class TenantScopedRepository<T extends { organizationId: unknown }> {
  constructor(
    private readonly model: Model<T>,
    private readonly organizationId: string,
  ) {}

  filter(extra: FilterQuery<T> = {}): FilterQuery<T> {
    return {
      ...extra,
      organizationId: new Types.ObjectId(this.organizationId),
    } as FilterQuery<T>;
  }

  find(extra: FilterQuery<T> = {}) {
    return this.model.find(this.filter(extra));
  }

  findOne(extra: FilterQuery<T> = {}) {
    return this.model.findOne(this.filter(extra));
  }

  findById(id: string) {
    return this.findOne({ _id: new Types.ObjectId(id) } as FilterQuery<T>);
  }

  create(data: Omit<T, "organizationId"> & Partial<Pick<T, "organizationId">>) {
    return this.model.create({
      ...data,
      organizationId: new Types.ObjectId(this.organizationId),
    });
  }

  updateOne(extra: FilterQuery<T>, update: Partial<T>) {
    return this.model.updateOne(this.filter(extra), update);
  }

  deleteOne(extra: FilterQuery<T>): Query<{ acknowledged: boolean; deletedCount: number }, T> {
    return this.model.deleteOne(this.filter(extra));
  }

  /** Rejects documents that belong to a different organization. */
  assertTenant(document: T | null): asserts document is T {
    if (!document) {
      return;
    }

    const docOrgId = String(document.organizationId);
    if (docOrgId !== this.organizationId) {
      throw new Error("Cross-tenant access denied");
    }
  }
}
