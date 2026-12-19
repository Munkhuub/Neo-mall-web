"use client";

import axios, { AxiosError } from "axios";
import { useAuthStore } from "@/stores/auth";
import { useGuestOrders } from "@/stores/guest-orders";

/** Browser API client. Requests go through the Next.js /api rewrite (same origin). */
export const api = axios.create({ baseURL: "/api", withCredentials: true });

api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  // A guest's order is opened with its key instead of a session.
  const orderId = /^\/(?:order|payment\/[a-z]+)\/([0-9a-f-]{36})$/.exec(config.url ?? "")?.[1];
  const key = orderId && useGuestOrders.getState().keys[orderId];
  if (key) config.headers["X-Order-Key"] = key;
  return config;
});

let refreshing: Promise<string | null> | null = null;

/** Exchanges the httpOnly refresh cookie for a new access token (single flight). */
export const refreshSession = () => {
  refreshing ??= axios
    .get("/api/auth/refresh", { withCredentials: true })
    .then(({ data }) => {
      // A guest gets { accessToken: null }.
      if (!data?.accessToken) {
        useAuthStore.getState().clearSession();
        return null;
      }
      useAuthStore.getState().setSession(data.accessToken, data.user);
      return data.accessToken as string;
    })
    .catch(() => {
      useAuthStore.getState().clearSession();
      return null;
    })
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
};

api.interceptors.response.use(undefined, async (error: AxiosError) => {
  const config = error.config as (typeof error.config & { _retried?: boolean }) | undefined;
  if (error.response?.status === 401 && config && !config._retried && !config.url?.startsWith("/auth/")) {
    config._retried = true;
    const token = await refreshSession();
    if (token) return api(config);
  }
  throw error;
});

/** Human-readable message from an API error. */
export const errorMessage = (error: unknown, fallback = "Алдаа гарлаа") => {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { message?: string } | undefined;
    return data?.message ?? fallback;
  }
  return fallback;
};
