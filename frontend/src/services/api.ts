import axios, { AxiosError } from "axios";

import type {
  ActivityLogResponse,
  ChatRequest,
  ChatResponse,
  DashboardStats,
  DocumentItem,
  DocumentListResponse,
  DocumentPreview,
  LoginRequest,
  LoginResponse,
  AdminUser,
  SystemStatus,
} from "@/types";

/**
 * Single Axios client for the FastAPI backend.
 * - Same-origin `/api` in production (Vercel routes /api/* to the backend)
 * - Vite dev proxy forwards /api to http://localhost:8000
 * - `withCredentials` sends the HTTP-only JWT cookie
 */
export const api = axios.create({
  baseURL: "/api",
  withCredentials: true,
  timeout: 60_000,
});

/** Explicit token fallback (used when the cookie cannot be set cross-origin). */
export function setAuthToken(token: string | null): void {
  if (token) {
    api.defaults.headers.common.Authorization = `Bearer ${token}`;
    localStorage.setItem("vu_admin_token", token);
  } else {
    delete api.defaults.headers.common.Authorization;
    localStorage.removeItem("vu_admin_token");
  }
}

const storedToken = localStorage.getItem("vu_admin_token");
if (storedToken) {
  api.defaults.headers.common.Authorization = `Bearer ${storedToken}`;
}

export function getErrorMessage(err: unknown): string {
  if (axios.isAxiosError(err)) {
    const ax = err as AxiosError<{ detail?: string }>;
    return ax.response?.data?.detail ?? ax.message;
  }
  return err instanceof Error ? err.message : "Unexpected error";
}

// ---------- Auth ----------
export const authApi = {
  login: async (payload: LoginRequest): Promise<LoginResponse> => {
    const { data } = await api.post<LoginResponse>("/auth/login", payload);
    return data;
  },
  logout: async (): Promise<void> => {
    await api.post("/auth/logout");
  },
  me: async (): Promise<AdminUser> => {
    const { data } = await api.get<AdminUser>("/auth/me");
    return data;
  },
};

// ---------- Dashboard ----------
export const dashboardApi = {
  stats: async (): Promise<DashboardStats> => {
    const { data } = await api.get<DashboardStats>("/admin/dashboard/stats");
    return data;
  },
  chatLogs: async (limit = 100): Promise<ActivityLogResponse> => {
    const { data } = await api.get<ActivityLogResponse>("/admin/chat-logs", {
      params: { limit },
    });
    return data;
  },
  systemStatus: async (): Promise<SystemStatus> => {
    const { data } = await api.get<SystemStatus>("/admin/system/status");
    return data;
  },
};

// ---------- Documents ----------
export const documentsApi = {
  list: async (): Promise<DocumentListResponse> => {
    const { data } = await api.get<DocumentListResponse>("/admin/documents");
    return data;
  },
  get: async (id: number): Promise<DocumentItem> => {
    const { data } = await api.get<DocumentItem>(`/admin/documents/${id}`);
    return data;
  },
  preview: async (id: number): Promise<DocumentPreview> => {
    const { data } = await api.get<DocumentPreview>(`/admin/documents/${id}/preview`);
    return data;
  },
  upload: async (file: File, title: string, onProgress?: (pct: number) => void) => {
    const form = new FormData();
    form.append("file", file);
    form.append("title", title);
    const { data } = await api.post<DocumentItem>("/admin/documents/upload", form, {
      timeout: 120_000,
      onUploadProgress: (e) => {
        if (e.total && onProgress) onProgress(Math.round((e.loaded * 100) / e.total));
      },
    });
    return data;
  },
  reprocess: async (id: number): Promise<DocumentItem> => {
    const { data } = await api.post<DocumentItem>(`/admin/documents/${id}/reprocess`);
    return data;
  },
  remove: async (id: number): Promise<void> => {
    await api.delete(`/admin/documents/${id}`);
  },
};

// ---------- Chat ----------
export const chatApi = {
  ask: async (payload: ChatRequest): Promise<ChatResponse> => {
    const { data } = await api.post<ChatResponse>("/chat", payload, { timeout: 90_000 });
    return data;
  },
};
