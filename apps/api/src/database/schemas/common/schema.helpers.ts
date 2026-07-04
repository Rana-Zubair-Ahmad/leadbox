import { Schema } from "mongoose";

/** Mongoose enum prop helper — NestJS requires explicit `type: String` for enums. */
export function stringEnum<T extends Record<string, string>>(enumObj: T) {
  return { type: String, enum: Object.values(enumObj) } as const;
}

/** Apply standard tenant compound index prefix — always query by organizationId first. */
export function addTenantIndexes(
  schema: Schema,
  extraIndexes: Record<string, 1 | -1 | "text">[] = [],
) {
  for (const fields of extraIndexes) {
    schema.index({ organizationId: 1, ...fields });
  }
}

/** Add soft-delete support — deletedAt null means active. */
export function addSoftDelete(schema: Schema) {
  schema.add({
    deletedAt: { type: Date, default: null, index: true },
  });

  schema.index({ organizationId: 1, deletedAt: 1 });
}

/** Exclude soft-deleted documents from find queries unless explicitly included. */
export function excludeSoftDeleted(schema: Schema) {
  schema.pre(/^find/, function (next) {
    const query = this as {
      getOptions(): { includeDeleted?: boolean };
      where(filter: Record<string, unknown>): void;
    };

    if (!query.getOptions()?.includeDeleted) {
      query.where({ deletedAt: null });
    }
    next();
  });
}

/** Read whether a schema path is required. */
export function isPathRequired(schema: Schema, pathName: string): boolean {
  const path = schema.path(pathName);
  if (!path) return false;
  return Boolean(path.isRequired);
}
