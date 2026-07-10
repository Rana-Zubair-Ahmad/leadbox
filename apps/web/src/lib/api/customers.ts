import type {
  ContactSummary,
  ConvertLeadPayload,
  ConvertLeadResult,
  CustomerListResponse,
  CustomerSummary,
} from "@leadbox/shared";
import { apiFetch } from "./client";

export function listCustomers(
  accessToken: string,
  params?: Record<string, string | number>,
): Promise<CustomerListResponse> {
  const query = params
    ? `?${new URLSearchParams(params as Record<string, string>).toString()}`
    : "";
  return apiFetch<CustomerListResponse>(`/customers${query}`, accessToken);
}

export function getCustomer(accessToken: string, id: string): Promise<CustomerSummary> {
  return apiFetch<CustomerSummary>(`/customers/${id}`, accessToken);
}

export function createCustomer(
  accessToken: string,
  data: Partial<CustomerSummary> & { name: string },
): Promise<CustomerSummary> {
  return apiFetch<CustomerSummary>("/customers", accessToken, {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export function updateCustomer(
  accessToken: string,
  id: string,
  data: Partial<CustomerSummary>,
): Promise<CustomerSummary> {
  return apiFetch<CustomerSummary>(`/customers/${id}`, accessToken, {
    method: "PATCH",
    body: JSON.stringify(data),
  });
}

export function deleteCustomer(accessToken: string, id: string): Promise<void> {
  return apiFetch<void>(`/customers/${id}`, accessToken, { method: "DELETE" });
}

export function listCustomerContacts(
  accessToken: string,
  customerId: string,
): Promise<ContactSummary[]> {
  return apiFetch<ContactSummary[]>(`/customers/${customerId}/contacts`, accessToken);
}

export function createCustomerContact(
  accessToken: string,
  customerId: string,
  data: Partial<ContactSummary> & { firstName: string },
): Promise<ContactSummary> {
  return apiFetch<ContactSummary>(`/customers/${customerId}/contacts`, accessToken, {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export function convertLead(
  accessToken: string,
  leadId: string,
  data?: ConvertLeadPayload,
): Promise<ConvertLeadResult> {
  return apiFetch<ConvertLeadResult>(`/leads/${leadId}/convert`, accessToken, {
    method: "POST",
    body: JSON.stringify(data ?? {}),
  });
}
