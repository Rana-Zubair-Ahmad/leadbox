import { Module } from "@nestjs/common";
import { DealsController } from "./deals.controller";
import { DealsService } from "./deals.service";
import { DealActivityService } from "./services/deal-activity.service";

@Module({
  controllers: [DealsController],
  providers: [DealsService, DealActivityService],
  exports: [DealsService],
})
export class DealsModule {}
