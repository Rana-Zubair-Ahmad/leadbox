import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { LoggerModule } from "nestjs-pino";
import { resolve } from "node:path";
import { CommonModule } from "./common/common.module";
import { DatabaseModule } from "./database/database.module";
import { SeedModule } from "./database/seed/seed.module";
import { HealthModule } from "./modules/health/health.module";
import { AuthModule } from "./modules/auth/auth.module";
import { RbacModule } from "./modules/rbac/rbac.module";
import { OrganizationsModule } from "./modules/organizations/organizations.module";
import { TeamsModule } from "./modules/teams/teams.module";
import { UsersModule } from "./modules/users/users.module";
import { LeadsModule } from "./modules/leads/leads.module";
import { PipelinesModule } from "./modules/pipelines/pipelines.module";
import { CustomersModule } from "./modules/customers/customers.module";
import { DealsModule } from "./modules/deals/deals.module";
import { TasksModule } from "./modules/tasks/tasks.module";
import { NotificationsModule } from "./modules/notifications/notifications.module";
import { AnalyticsModule } from "./modules/analytics/analytics.module";
import { BillingModule } from "./modules/billing/billing.module";
import { TemplatesModule } from "./modules/templates/templates.module";
import { AttachmentsModule } from "./modules/attachments/attachments.module";
import { AuditModule } from "./modules/audit/audit.module";
import { JobsModule } from "./modules/jobs/jobs.module";
import { IntegrationsModule } from "./modules/integrations/integrations.module";
import { WhatsAppModule } from "./modules/whatsapp/whatsapp.module";
import { AiModule } from "./modules/ai/ai.module";
import { validateEnv } from "./config/env.validation";
import { redactRequestLog } from "./config/http.config";
import jwtConfig from "./config/jwt.config";

/** Monorepo root — .env lives next to package.json; API cwd is always apps/api. */
const monorepoRoot = resolve(process.cwd(), "../..");

/**
 * Root application module.
 * Wires configuration, logging, database connections, and feature modules.
 */
@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: [
        resolve(monorepoRoot, ".env.local"),
        resolve(monorepoRoot, ".env"),
      ],
      load: [jwtConfig],
      validate: validateEnv,
    }),
    LoggerModule.forRoot({
      pinoHttp: {
        level: process.env.LOG_LEVEL ?? "info",
        redact: ["req.headers.authorization", "req.headers.cookie"],
        serializers: { req: redactRequestLog },
        transport:
          process.env.NODE_ENV !== "production"
            ? { target: "pino-pretty", options: { colorize: true } }
            : undefined,
      },
    }),
    CommonModule,
    DatabaseModule,
    SeedModule,
    HealthModule,
    RbacModule,
    AuthModule,
    OrganizationsModule,
    TeamsModule,
    UsersModule,
    LeadsModule,
    PipelinesModule,
    CustomersModule,
    DealsModule,
    TasksModule,
    NotificationsModule,
    AnalyticsModule,
    BillingModule,
    TemplatesModule,
    AttachmentsModule,
    AuditModule,
    JobsModule,
    IntegrationsModule,
    WhatsAppModule,
    AiModule,
  ],
})
export class AppModule {}
