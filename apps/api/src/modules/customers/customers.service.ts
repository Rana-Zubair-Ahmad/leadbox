import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { FilterQuery, Model, Types } from "mongoose";
import { CustomerListResponse, CustomerSummary, ContactSummary } from "@leadbox/shared";
import { Customer, CustomerDocument } from "../../database/schemas/customer.schema";
import { Contact, ContactDocument } from "../../database/schemas/contact.schema";
import { User } from "../../database/schemas/user.schema";
import { TenantScopedRepository } from "../../common/tenant/tenant-scoped.repository";
import {
  CreateContactDto,
  CreateCustomerDto,
  CustomerListQueryDto,
  UpdateContactDto,
  UpdateCustomerDto,
} from "./dto/customer.dto";

@Injectable()
export class CustomersService {
  constructor(
    @InjectModel(Customer.name) private readonly customerModel: Model<Customer>,
    @InjectModel(Contact.name) private readonly contactModel: Model<Contact>,
    @InjectModel(User.name) private readonly userModel: Model<User>,
  ) {}

  async list(organizationId: string, query: CustomerListQueryDto): Promise<CustomerListResponse> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 50;
    const filter: FilterQuery<Customer> = { organizationId, deletedAt: null };

    if (query.assignedTo) filter.assignedTo = query.assignedTo;
    if (query.search?.trim()) {
      filter.$text = { $search: query.search.trim() };
    }

    const [items, total] = await Promise.all([
      this.customerModel
        .find(filter)
        .sort(query.search ? { score: { $meta: "textScore" } } : { createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean<CustomerDocument[]>(),
      this.customerModel.countDocuments(filter),
    ]);

    return {
      items: await this.enrichCustomers(organizationId, items),
      total,
      page,
      limit,
    };
  }

  async getById(organizationId: string, customerId: string): Promise<CustomerSummary> {
    const repo = new TenantScopedRepository(this.customerModel, organizationId);
    const customer = await repo.findById(customerId).lean<CustomerDocument>();
    if (!customer) throw new NotFoundException("Customer not found");
    const [summary] = await this.enrichCustomers(organizationId, [customer]);
    return summary;
  }

  async create(organizationId: string, dto: CreateCustomerDto): Promise<CustomerSummary> {
    const customer = await this.customerModel.create({
      organizationId,
      name: dto.name.trim(),
      email: dto.email?.toLowerCase().trim(),
      phone: dto.phone?.trim(),
      website: dto.website?.trim(),
      industry: dto.industry?.trim(),
      assignedTo: dto.assignedTo,
      leadId: dto.leadId,
      lifetimeValue: dto.lifetimeValue ?? 0,
    });

    return this.getById(organizationId, customer._id.toString());
  }

  async update(
    organizationId: string,
    customerId: string,
    dto: UpdateCustomerDto,
  ): Promise<CustomerSummary> {
    const repo = new TenantScopedRepository(this.customerModel, organizationId);
    const customer = await repo.findById(customerId);
    if (!customer) throw new NotFoundException("Customer not found");

    if (dto.name) customer.name = dto.name.trim();
    if (dto.email !== undefined) customer.email = dto.email?.toLowerCase().trim();
    if (dto.phone !== undefined) customer.phone = dto.phone?.trim();
    if (dto.website !== undefined) customer.website = dto.website?.trim();
    if (dto.industry !== undefined) customer.industry = dto.industry?.trim();
    if (dto.assignedTo !== undefined) customer.assignedTo = dto.assignedTo;
    if (dto.lifetimeValue !== undefined) customer.lifetimeValue = dto.lifetimeValue;

    await customer.save();
    return this.getById(organizationId, customerId);
  }

  async remove(organizationId: string, customerId: string): Promise<void> {
    const repo = new TenantScopedRepository(this.customerModel, organizationId);
    const customer = await repo.findById(customerId);
    if (!customer) throw new NotFoundException("Customer not found");
    await this.customerModel.updateOne(
      { _id: customer._id, organizationId },
      { deletedAt: new Date() },
    );
  }

  async listContacts(organizationId: string, customerId: string): Promise<ContactSummary[]> {
    await this.getById(organizationId, customerId);
    const contacts = await this.contactModel
      .find({ organizationId, customerId, deletedAt: null })
      .sort({ isPrimary: -1, createdAt: 1 })
      .lean<ContactDocument[]>();
    return contacts.map(toContactSummary);
  }

  async createContact(
    organizationId: string,
    customerId: string,
    dto: CreateContactDto,
  ): Promise<ContactSummary> {
    await this.getById(organizationId, customerId);

    if (dto.isPrimary) {
      await this.contactModel.updateMany(
        { organizationId, customerId },
        { isPrimary: false },
      );
    }

    const contact = await this.contactModel.create({
      organizationId,
      customerId,
      firstName: dto.firstName.trim(),
      lastName: dto.lastName?.trim(),
      email: dto.email?.toLowerCase().trim(),
      phone: dto.phone?.trim(),
      title: dto.title?.trim(),
      isPrimary: dto.isPrimary ?? false,
    });

    return toContactSummary(contact);
  }

  async updateContact(
    organizationId: string,
    customerId: string,
    contactId: string,
    dto: UpdateContactDto,
  ): Promise<ContactSummary> {
    await this.getById(organizationId, customerId);

    const contact = await this.contactModel.findOne({
      _id: contactId,
      organizationId,
      customerId,
      deletedAt: null,
    });
    if (!contact) throw new NotFoundException("Contact not found");

    if (dto.isPrimary) {
      await this.contactModel.updateMany(
        { organizationId, customerId },
        { isPrimary: false },
      );
    }

    if (dto.firstName) contact.firstName = dto.firstName.trim();
    if (dto.lastName !== undefined) contact.lastName = dto.lastName?.trim();
    if (dto.email !== undefined) contact.email = dto.email?.toLowerCase().trim();
    if (dto.phone !== undefined) contact.phone = dto.phone?.trim();
    if (dto.title !== undefined) contact.title = dto.title?.trim();
    if (dto.isPrimary !== undefined) contact.isPrimary = dto.isPrimary;

    await contact.save();
    return toContactSummary(contact);
  }

  async removeContact(
    organizationId: string,
    customerId: string,
    contactId: string,
  ): Promise<void> {
    await this.getById(organizationId, customerId);
    const result = await this.contactModel.updateOne(
      { _id: contactId, organizationId, customerId, deletedAt: null },
      { deletedAt: new Date() },
    );
    if (result.matchedCount === 0) throw new NotFoundException("Contact not found");
  }

  async enrichCustomers(
    organizationId: string,
    customers: CustomerDocument[],
  ): Promise<CustomerSummary[]> {
    if (customers.length === 0) return [];

    const assigneeIds = customers.map((c) => c.assignedTo).filter(Boolean) as string[];
    // Aggregations skip Mongoose casting — keep ObjectIds for both match fields.
    const customerIds = customers.map((c) => c._id);

    const [users, contactCounts] = await Promise.all([
      this.userModel.find({ _id: { $in: assigneeIds }, organizationId }).lean(),
      this.contactModel.aggregate<{ _id: Types.ObjectId; count: number }>([
        {
          $match: {
            organizationId: new Types.ObjectId(organizationId),
            customerId: { $in: customerIds },
            deletedAt: null,
          },
        },
        { $group: { _id: "$customerId", count: { $sum: 1 } } },
      ]),
    ]);

    const userMap = new Map(users.map((u) => [u._id.toString(), `${u.firstName} ${u.lastName}`.trim()]));
    const countMap = new Map(contactCounts.map((c) => [c._id.toString(), c.count]));

    return customers.map((customer) =>
      toCustomerSummary(
        customer,
        userMap.get(customer.assignedTo?.toString() ?? ""),
        countMap.get(customer._id.toString()) ?? 0,
      ),
    );
  }
}

function toCustomerSummary(
  customer: CustomerDocument,
  assignedToName?: string,
  contactCount = 0,
): CustomerSummary {
  return {
    id: customer._id.toString(),
    name: customer.name,
    email: customer.email,
    phone: customer.phone,
    website: customer.website,
    industry: customer.industry,
    assignedTo: customer.assignedTo?.toString(),
    assignedToName: assignedToName || undefined,
    leadId: customer.leadId?.toString(),
    lifetimeValue: customer.lifetimeValue,
    currency: customer.currency,
    tags: customer.tags ?? [],
    contactCount,
    createdAt: (customer as { createdAt?: Date }).createdAt?.toISOString() ?? new Date().toISOString(),
  };
}

function toContactSummary(contact: ContactDocument): ContactSummary {
  return {
    id: contact._id.toString(),
    customerId: contact.customerId?.toString(),
    leadId: contact.leadId?.toString(),
    firstName: contact.firstName,
    lastName: contact.lastName,
    email: contact.email,
    phone: contact.phone,
    title: contact.title,
    isPrimary: contact.isPrimary,
    createdAt: (contact as { createdAt?: Date }).createdAt?.toISOString() ?? new Date().toISOString(),
  };
}
