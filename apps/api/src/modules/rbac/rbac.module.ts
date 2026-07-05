import { Module, OnModuleInit } from "@nestjs/common";
import { PermissionsController } from "./permissions.controller";
import { RolesController } from "./roles.controller";
import { PermissionsService } from "./services/permissions.service";
import { RolesService } from "./services/roles.service";

@Module({
  controllers: [PermissionsController, RolesController],
  providers: [PermissionsService, RolesService],
  exports: [PermissionsService, RolesService],
})
export class RbacModule implements OnModuleInit {
  constructor(private readonly permissionsService: PermissionsService) {}

  async onModuleInit() {
    await this.permissionsService.ensureCatalogSeeded();
  }
}
