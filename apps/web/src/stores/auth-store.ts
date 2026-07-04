"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { AuthUser } from "@leadbox/shared";
import * as authApi from "@/lib/api/auth";
import type { LoginFormValues, RegisterFormValues } from "@/lib/validations/auth";

interface AuthState {
  user: AuthUser | null;
  accessToken: string | null;
  expiresAt: number | null;
  isLoading: boolean;
  setSession: (user: AuthUser, accessToken: string, expiresIn: number) => void;
  clearSession: () => void;
  register: (data: RegisterFormValues) => Promise<void>;
  login: (data: LoginFormValues) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<boolean>;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      accessToken: null,
      expiresAt: null,
      isLoading: false,

      setSession: (user, accessToken, expiresIn) => {
        set({
          user,
          accessToken,
          expiresAt: Date.now() + expiresIn * 1000,
        });
      },

      clearSession: () => {
        set({ user: null, accessToken: null, expiresAt: null });
      },

      register: async (data) => {
        set({ isLoading: true });
        try {
          const response = await authApi.register(data);
          get().setSession(response.user, response.tokens.accessToken, response.tokens.expiresIn);
        } finally {
          set({ isLoading: false });
        }
      },

      login: async (data) => {
        set({ isLoading: true });
        try {
          const response = await authApi.login(data);
          get().setSession(response.user, response.tokens.accessToken, response.tokens.expiresIn);
        } finally {
          set({ isLoading: false });
        }
      },

      logout: async () => {
        try {
          await authApi.logout();
        } finally {
          get().clearSession();
        }
      },

      refresh: async () => {
        try {
          const response = await authApi.refreshSession();
          get().setSession(response.user, response.tokens.accessToken, response.tokens.expiresIn);
          return true;
        } catch {
          get().clearSession();
          return false;
        }
      },
    }),
    {
      name: "leadbox-auth",
      partialize: (state) => ({
        user: state.user,
        accessToken: state.accessToken,
        expiresAt: state.expiresAt,
      }),
    },
  ),
);
