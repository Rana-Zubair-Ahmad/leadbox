import { Module } from "@nestjs/common";
import { OrganizationsController } from "./organizations.controller";
import { OrganizationsService } from "./organizations.service";
import { SettingsService } from "./settings.service";

@Module({
  controllers: [OrganizationsController],
  providers: [OrganizationsService, SettingsService],
  exports: [OrganizationsService, SettingsService],
})
export class OrganizationsModule {}
