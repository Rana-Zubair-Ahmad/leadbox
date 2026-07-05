import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { LoggerModule } from "nestjs-pino";
import { CommonModule } from "./common/common.module";
import { DatabaseModule } from "./database/database.module";
import { SeedModule } from "./database/seed/seed.module";
import { HealthModule } from "./modules/health/health.module";
import { AuthModule } from "./modules/auth/auth.module";
import { RbacModule } from "./modules/rbac/rbac.module";
import jwtConfig from "./config/jwt.config";

/**
 * Root application module.
 * Wires configuration, logging, database connections, and feature modules.
 */
@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: [".env.local", ".env"],
      load: [jwtConfig],
    }),
    LoggerModule.forRoot({
      pinoHttp: {
        level: process.env.LOG_LEVEL ?? "info",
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
  ],
})
export class AppModule {}
