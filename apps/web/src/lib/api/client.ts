import { API_VERSION, type HealthResponse } from "@leadbox/shared";

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

export function getHealth(): Promise<HealthResponse> {
  return fetch(`${API_BASE}/api/${API_VERSION}/health`).then(async (response) => {
    if (!response.ok) throw new Error("Health check failed");
    return response.json() as Promise<HealthResponse>;
  });
}

export async function apiFetch<T>(
  path: string,
  accessToken: string | null,
  init?: RequestInit,
): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(init?.headers as Record<string, string> | undefined),
  };

  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }

  const response = await fetch(`${API_BASE}/api/${API_VERSION}${path}`, {
    ...init,
    credentials: "include",
    headers,
  });

  if (response.status === 204) {
    return undefined as T;
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const message =
      typeof data.message === "string"
        ? data.message
        : Array.isArray(data.message)
          ? data.message.join(", ")
          : "Request failed";
    throw new Error(message);
  }

  return data as T;
}
