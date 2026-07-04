import type { AuthResponse, AuthUser } from "@leadbox/shared";
import { API_VERSION } from "@leadbox/shared";
import type { LoginFormValues, RegisterFormValues } from "@/lib/validations/auth";

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

async function authFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}/api/${API_VERSION}${path}`, {
    ...init,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...init?.headers,
    },
  });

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

export function register(data: RegisterFormValues): Promise<AuthResponse> {
  return authFetch<AuthResponse>("/auth/register", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export function login(data: LoginFormValues): Promise<AuthResponse> {
  return authFetch<AuthResponse>("/auth/login", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export function refreshSession(): Promise<AuthResponse> {
  return authFetch<AuthResponse>("/auth/refresh", { method: "POST" });
}

export function logout(): Promise<{ message: string }> {
  return authFetch<{ message: string }>("/auth/logout", { method: "POST" });
}

export function getMe(accessToken: string): Promise<AuthUser> {
  return authFetch<AuthUser>("/auth/me", {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
}

export function verifyEmail(token: string): Promise<{ message: string }> {
  return authFetch<{ message: string }>("/auth/verify-email", {
    method: "POST",
    body: JSON.stringify({ token }),
  });
}
