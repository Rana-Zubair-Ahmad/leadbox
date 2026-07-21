import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from "@nestjs/common";
import { Observable, tap } from "rxjs";
import { AuditAction, RequestUser } from "@leadbox/shared";
import { AuditService } from "../../modules/audit/audit.service";

const METHOD_ACTION: Record<string, AuditAction> = {
  POST: AuditAction.CREATE,
  PATCH: AuditAction.UPDATE,
  PUT: AuditAction.UPDATE,
  DELETE: AuditAction.DELETE,
};

/** Append-only audit trail for mutating API requests. */
@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(private readonly auditService: AuditService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = context.switchToHttp().getRequest<{
      method: string;
      path: string;
      params: Record<string, string>;
      user?: RequestUser;
      ip?: string;
      headers: Record<string, string | undefined>;
    }>();

    const action = METHOD_ACTION[req.method];
    if (!action || !req.user?.organizationId) {
      return next.handle();
    }

    // Skip noisy/auth-token endpoints
    if (
      req.path.includes("/auth/") ||
      req.path.includes("/health") ||
      req.path.includes("/notifications")
    ) {
      return next.handle();
    }

    const resource = extractResource(req.path);
    if (!resource || resource === "analytics") {
      return next.handle();
    }

    return next.handle().pipe(
      tap({
        next: () => {
          void this.auditService.record({
            organizationId: req.user!.organizationId,
            userId: req.user!.sub,
            action,
            resource,
            resourceId: req.params.id ?? req.params.leadId ?? req.params.dealId,
            ipAddress: req.ip,
            userAgent: req.headers["user-agent"],
          });
        },
      }),
    );
  }
}

function extractResource(path: string): string | null {
  const cleaned = path.replace(/^\/api\/v1\/?/, "").split("?")[0];
  const segment = cleaned.split("/").filter(Boolean)[0];
  return segment ?? null;
}
