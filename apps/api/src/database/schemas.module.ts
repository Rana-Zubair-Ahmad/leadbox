import { Global, Module } from "@nestjs/common";
import { MongooseModule } from "@nestjs/mongoose";
import { SCHEMA_REGISTRATIONS } from "./schemas";

/**
 * Registers all LeadBox Mongoose schemas.
 * Global so feature modules can inject models without re-importing.
 */
@Global()
@Module({
  imports: [MongooseModule.forFeature([...SCHEMA_REGISTRATIONS])],
  exports: [MongooseModule],
})
export class SchemasModule {}
