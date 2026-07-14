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

export interface Summary {
  workersOnSite: number;
  progress: { plannedPct: number; verifiedPct: number };
  safety: { openObservations: number; openIncidents: number; activeSos: number; openItems: number };
  avgIncidentResponseSeconds: number | null;
  tasks: { open: number; done: number; verified: number; total: number };
}
export interface Insight {
  level: "ok" | "info" | "warn" | "danger";
  text: string;
  textAr: string;
}
export interface EarnedValueZone {
  zoneId: string;
  name: string;
  nameAr: string;
  hours: number;
  plannedPct: number;
  verifiedPct: number;
  lei: number | null;
  activePermits: number;
  openHighObservations: number;
  insight: Insight;
}
export interface EarnedValue {
  period: string;
  shiftHours: number;
  totalHours: number;
  zones: EarnedValueZone[];
}
export interface ObservationRow {
  id: string;
  number: string;
  type: string;
  severity: string;
  status: string;
  description?: string | null;
  createdAt: string;
}
export interface SosRow {
  id: string;
  status: string;
  raisedAt: string;
  responseSeconds?: number | null;
}
export interface DocumentRow {
  id: string;
  number?: string | null;
  title: string;
  category: string;
  status: string;
  updatedAt: string;
}
export interface RfiRow {
  id: string;
  number: string;
  question: string;
  status: string;
  dueAt?: string | null;
  answer?: string | null;
  overdue: boolean;
}
export interface NotificationRow {
  id: string;
  type: string;
  titleAr: string;
  bodyAr: string;
  readAt: string | null;
  createdAt: string;
}
export interface ReportRunRow {
  id: string;
  period: string;
  createdAt: string;
  docxFileId?: string | null;
  pdfFileId?: string | null;
}

export const api = {
  login: (email: string, password: string) =>
    request<{ accessToken: string }>("/auth/login", {
      method: "POST",
      body: { email, password },
    }),
  projects: () => request<Project[]>("/projects"),
  project: (id: string) => request<Project>(`/projects/${id}`),
  summary: (id: string) => request<Summary>(`/projects/${id}/summary`),
  earnedValue: (id: string, period?: string) =>
    request<EarnedValue>(`/projects/${id}/earned-value${period ? `?period=${period}` : ""}`),
  observations: (id: string) => request<ObservationRow[]>(`/projects/${id}/observations`),
  sos: (id: string) => request<SosRow[]>(`/projects/${id}/sos`),
  documents: (id: string, search?: string) =>
    request<DocumentRow[]>(
      `/projects/${id}/documents${search ? `?search=${encodeURIComponent(search)}` : ""}`,
    ),
  rfis: (id: string) => request<RfiRow[]>(`/projects/${id}/rfis`),
  notifications: (unread?: boolean) =>
    request<NotificationRow[]>(`/notifications${unread ? "?unread=true" : ""}`),
  markRead: (id: string) =>
    request<NotificationRow>(`/notifications/${id}/read`, { method: "POST" }),
  markAllRead: () =>
    request<{ updated: number }>("/notifications/read-all", { method: "POST" }),
  reports: (id: string) => request<ReportRunRow[]>(`/projects/${id}/reports`),
  generateReport: (id: string, period: string) =>
    request<ReportRunRow>(`/projects/${id}/reports/monthly?period=${period}`, {
      method: "POST",
      body: {},
    }),
  report: (id: string) =>
    request<ReportRunRow & { docxUrl: string | null; pdfUrl: string | null }>(
      `/reports/${id}`,
    ),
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
