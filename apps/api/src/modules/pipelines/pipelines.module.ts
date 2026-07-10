import { Module } from "@nestjs/common";
import { DealsModule } from "../deals/deals.module";
import { LeadsModule } from "../leads/leads.module";
import { PipelinesController } from "./pipelines.controller";
import { PipelinesService } from "./pipelines.service";

@Module({
  imports: [LeadsModule, DealsModule],
  controllers: [PipelinesController],
  providers: [PipelinesService],
})
export class PipelinesModule {}
