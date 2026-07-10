/** Customer summary for list and detail views. */
export interface CustomerSummary {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  website?: string;
  industry?: string;
  assignedTo?: string;
  assignedToName?: string;
  leadId?: string;
  lifetimeValue: number;
  currency: string;
  tags: Array<{ name: string; color?: string }>;
  contactCount?: number;
  createdAt: string;
}

/** Contact person linked to a customer. */
export interface ContactSummary {
  id: string;
  customerId?: string;
  leadId?: string;
  firstName: string;
  lastName?: string;
  email?: string;
  phone?: string;
  title?: string;
  isPrimary: boolean;
  createdAt: string;
}

/** Paginated customer list response. */
export interface CustomerListResponse {
  items: CustomerSummary[];
  total: number;
  page: number;
  limit: number;
}

/** Options when converting a lead to a customer. */
export interface ConvertLeadPayload {
  createDeal?: boolean;
  dealTitle?: string;
}

/** Result of lead conversion. */
export interface ConvertLeadResult {
  leadId: string;
  customer: CustomerSummary;
  contact: ContactSummary;
  dealId?: string;
}
