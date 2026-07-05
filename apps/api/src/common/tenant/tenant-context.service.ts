import { AsyncLocalStorage } from "node:async_hooks";
import { Injectable } from "@nestjs/common";
import type { TenantContext } from "@leadbox/shared";

/** Propagates tenant context to services without passing organizationId through every call. */
@Injectable()
export class TenantContextService {
  private readonly storage = new AsyncLocalStorage<TenantContext>();

  run<T>(context: TenantContext, fn: () => T): T {
    return this.storage.run(context, fn);
  }

  get(): TenantContext | undefined {
    return this.storage.getStore();
  }

  require(): TenantContext {
    const context = this.get();
    if (!context) {
      throw new Error("Tenant context is not available");
    }
    return context;
  }

  getOrganizationId(): string {
    return this.require().organizationId;
  }
}
