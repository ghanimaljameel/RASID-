"use client";

const BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001/api/v1";

const TOKEN_KEY = "rasid.owner.token";

export const getToken = () =>
  typeof window === "undefined" ? null : window.localStorage.getItem(TOKEN_KEY);
export const setToken = (t: string) => window.localStorage.setItem(TOKEN_KEY, t);
export const clearToken = () => window.localStorage.removeItem(TOKEN_KEY);

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

async function request<T>(
  path: string,
  opts: { method?: string; body?: unknown } = {},
): Promise<T> {
  const token = getToken();
  const res = await fetch(`${BASE_URL}${path}`, {
    method: opts.method ?? "GET",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  if (!res.ok) {
    let msg = res.statusText;
    try {
      const j = (await res.json()) as { message?: string | string[] };
      msg = Array.isArray(j.message) ? j.message.join(", ") : j.message ?? msg;
    } catch {
      /* keep statusText */
    }
    throw new ApiError(res.status, msg);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export interface Project {
  id: string;
  name: string;
  nameAr: string;
  code: string;
  status: string;
}
export interface Weather {
  tempC: number;
  condition: string;
}
export interface DailyLogSummary {
  id: string;
  date: string;
  zoneId: string;
  headcount: number;
  status: "DRAFT" | "SUBMITTED" | "APPROVED" | "RETURNED";
  workDoneAr?: string | null;
  _count?: { photos: number };
}
export interface Photo {
  id: string;
  url: string | null;
  caption?: string | null;
  takenAt: string;
  lat?: number | null;
  lng?: number | null;
}
export interface DailyLogDetail extends DailyLogSummary {
  weather?: Weather | null;
  returnReason?: string | null;
  photos: Photo[];
}

export const api = {
  login: (email: string, password: string) =>
    request<{ accessToken: string }>("/auth/login", {
      method: "POST",
      body: { email, password },
    }),
  projects: () => request<Project[]>("/projects"),
  logs: (projectId: string, status?: string) =>
    request<DailyLogSummary[]>(
      `/projects/${projectId}/daily-logs${status ? `?status=${status}` : ""}`,
    ),
  log: (id: string) => request<DailyLogDetail>(`/daily-logs/${id}`),
  approve: (id: string) =>
    request<DailyLogDetail>(`/daily-logs/${id}/approve`, { method: "POST" }),
  returnLog: (id: string, reason: string) =>
    request<DailyLogDetail>(`/daily-logs/${id}/return`, {
      method: "POST",
      body: { reason },
    }),
};
