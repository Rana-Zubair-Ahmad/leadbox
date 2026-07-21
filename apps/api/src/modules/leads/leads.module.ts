import { Module } from "@nestjs/common";
import { LeadsController } from "./leads.controller";
import { LeadsService } from "./leads.service";
import { LeadActivityService } from "./services/lead-activity.service";

@Module({
  controllers: [LeadsController],
  providers: [LeadsService, LeadActivityService],
  exports: [LeadsService, LeadActivityService],
})
export class LeadsModule {}
