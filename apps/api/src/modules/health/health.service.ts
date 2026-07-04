import { Injectable, Inject } from "@nestjs/common";
import { InjectConnection } from "@nestjs/mongoose";
import { Connection } from "mongoose";
import Redis from "ioredis";
import { HealthResponse, ServiceStatus } from "@leadbox/shared";
import { REDIS_CLIENT } from "../../database/redis.constants";

/**
 * Health check service — verifies MongoDB and Redis connectivity.
 * Returns degraded status if either dependency is unreachable.
 */
@Injectable()
export class HealthService {
  constructor(
    @InjectConnection() private readonly mongoConnection: Connection,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
  ) {}

  async check(): Promise<HealthResponse> {
    const [db, redis] = await Promise.all([
      this.checkMongo(),
      this.checkRedis(),
    ]);

    const allUp = db === "up" && redis === "up";
    const allDown = db === "down" && redis === "down";

    return {
      status: allUp ? "ok" : allDown ? "error" : "degraded",
      db,
      redis,
      timestamp: new Date().toISOString(),
      version: "0.1.0",
    };
  }

  private async checkMongo(): Promise<ServiceStatus> {
    try {
      if (this.mongoConnection.readyState !== 1) {
        await this.mongoConnection.asPromise();
      }
      await this.mongoConnection.db?.admin().ping();
      return "up";
    } catch {
      return "down";
    }
  }

  private async checkRedis(): Promise<ServiceStatus> {
    try {
      const result = await this.redis.ping();
      return result === "PONG" ? "up" : "down";
    } catch {
      return "down";
    }
  }
}
