import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger";
import { RequestUser } from "@leadbox/shared";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { RequirePermissions } from "../../common/decorators/require-permissions.decorator";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { PermissionsGuard } from "../../common/guards/permissions.guard";
import { TenantGuard } from "../../common/guards/tenant.guard";
import {
  ContactSummaryDto,
  CreateContactDto,
  CreateCustomerDto,
  CustomerListQueryDto,
  CustomerListResponseDto,
  CustomerSummaryDto,
  UpdateContactDto,
  UpdateCustomerDto,
} from "./dto/customer.dto";
import { CustomersService } from "./customers.service";

@ApiTags("Customers")
@Controller("customers")
@UseGuards(JwtAuthGuard, TenantGuard, PermissionsGuard)
@ApiBearerAuth()
export class CustomersController {
  constructor(private readonly customersService: CustomersService) {}

  @Get()
  @RequirePermissions("customers:read")
  @ApiOperation({ summary: "List customers with filters" })
  @ApiResponse({ status: 200, type: CustomerListResponseDto })
  list(
    @CurrentUser() user: RequestUser,
    @Query() query: CustomerListQueryDto,
  ): Promise<CustomerListResponseDto> {
    return this.customersService.list(user.organizationId, query);
  }

  @Post()
  @RequirePermissions("customers:write")
  @ApiOperation({ summary: "Create a customer" })
  @ApiResponse({ status: 201, type: CustomerSummaryDto })
  create(
    @CurrentUser() user: RequestUser,
    @Body() dto: CreateCustomerDto,
  ): Promise<CustomerSummaryDto> {
    return this.customersService.create(user.organizationId, dto);
  }

  @Get(":id")
  @RequirePermissions("customers:read")
  @ApiOperation({ summary: "Get customer by ID" })
  @ApiResponse({ status: 200, type: CustomerSummaryDto })
  get(@CurrentUser() user: RequestUser, @Param("id") id: string): Promise<CustomerSummaryDto> {
    return this.customersService.getById(user.organizationId, id);
  }

  @Patch(":id")
  @RequirePermissions("customers:write")
  @ApiOperation({ summary: "Update a customer" })
  @ApiResponse({ status: 200, type: CustomerSummaryDto })
  update(
    @CurrentUser() user: RequestUser,
    @Param("id") id: string,
    @Body() dto: UpdateCustomerDto,
  ): Promise<CustomerSummaryDto> {
    return this.customersService.update(user.organizationId, id, dto);
  }

  @Delete(":id")
  @HttpCode(204)
  @RequirePermissions("customers:write")
  @ApiOperation({ summary: "Delete a customer" })
  @ApiResponse({ status: 204 })
  async remove(@CurrentUser() user: RequestUser, @Param("id") id: string): Promise<void> {
    await this.customersService.remove(user.organizationId, id);
  }

  @Get(":id/contacts")
  @RequirePermissions("customers:read")
  @ApiOperation({ summary: "List contacts for a customer" })
  @ApiResponse({ status: 200, type: [ContactSummaryDto] })
  listContacts(
    @CurrentUser() user: RequestUser,
    @Param("id") id: string,
  ): Promise<ContactSummaryDto[]> {
    return this.customersService.listContacts(user.organizationId, id);
  }

  @Post(":id/contacts")
  @RequirePermissions("customers:write")
  @ApiOperation({ summary: "Add a contact to a customer" })
  @ApiResponse({ status: 201, type: ContactSummaryDto })
  createContact(
    @CurrentUser() user: RequestUser,
    @Param("id") id: string,
    @Body() dto: CreateContactDto,
  ): Promise<ContactSummaryDto> {
    return this.customersService.createContact(user.organizationId, id, dto);
  }

  @Patch(":id/contacts/:contactId")
  @RequirePermissions("customers:write")
  @ApiOperation({ summary: "Update a contact" })
  @ApiResponse({ status: 200, type: ContactSummaryDto })
  updateContact(
    @CurrentUser() user: RequestUser,
    @Param("id") id: string,
    @Param("contactId") contactId: string,
    @Body() dto: UpdateContactDto,
  ): Promise<ContactSummaryDto> {
    return this.customersService.updateContact(user.organizationId, id, contactId, dto);
  }

  @Delete(":id/contacts/:contactId")
  @HttpCode(204)
  @RequirePermissions("customers:write")
  @ApiOperation({ summary: "Delete a contact" })
  @ApiResponse({ status: 204 })
  async removeContact(
    @CurrentUser() user: RequestUser,
    @Param("id") id: string,
    @Param("contactId") contactId: string,
  ): Promise<void> {
    await this.customersService.removeContact(user.organizationId, id, contactId);
  }
}
