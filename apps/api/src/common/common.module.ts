import { Global, Module } from "@nestjs/common";
import { APP_INTERCEPTOR } from "@nestjs/core";
import { TenantContextService } from "./tenant/tenant-context.service";
import { TenantContextInterceptor } from "./tenant/tenant-context.interceptor";
import { PermissionsGuard } from "./guards/permissions.guard";
import { TenantGuard } from "./guards/tenant.guard";

/** Shared guards, tenant context, and interceptors used across feature modules. */
@Global()
@Module({
  providers: [
    TenantContextService,
    TenantContextInterceptor,
    PermissionsGuard,
    TenantGuard,
    {
      provide: APP_INTERCEPTOR,
      useClass: TenantContextInterceptor,
    },
  ],
  exports: [TenantContextService, PermissionsGuard, TenantGuard],
})
export class CommonModule {}
