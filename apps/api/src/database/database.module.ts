import { Global, Module } from "@nestjs/common";
import { MongooseModule } from "@nestjs/mongoose";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { RedisModule } from "./redis.module";
import { SchemasModule } from "./schemas.module";

/**
 * Database module — registers MongoDB and Redis connections.
 * Global so any feature module can inject connections without re-importing.
 */
@Global()
@Module({
  imports: [
    MongooseModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        uri: config.get<string>("MONGODB_URI", "mongodb://localhost:27017/leadbox"),
        serverSelectionTimeoutMS: 5000,
      }),
    }),
    RedisModule,
    SchemasModule,
  ],
  exports: [MongooseModule, RedisModule, SchemasModule],
})
export class DatabaseModule {}
