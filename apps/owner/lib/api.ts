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

// ---- i-BoQ ----
export interface BoqRefNode {
  code: string;
  name: string;
  nameAr: string;
}
export interface BoqReference {
  version: string;
  chapters: Array<BoqRefNode & { subchapters: BoqRefNode[] }>;
  classifier: { termWeights: number[]; nodeWeights: number[]; termOrness: number; nodeOrness: number };
}
export type BoqRole = "code" | "description" | "unit" | "quantity" | "rate" | "amount";
export interface BoqSchema {
  table?: { sheets?: string[]; headerRow?: number; columns?: Partial<Record<BoqRole, string | number>> };
  xml?: { itemTag?: string; groupTag?: string; groupTitle?: string; fields?: Partial<Record<BoqRole, string>> };
}
export interface BoqUpload {
  fileName: string;
  contentBase64: string;
  name?: string;
  schema?: BoqSchema;
}
export interface BoqSheetLayout {
  sheet: string;
  headerRow: number;
  columns: Partial<Record<BoqRole, number>>;
  detection: "schema" | "header" | "content";
  items: number;
  headings: number;
  skipped: number;
}
export interface BoqLayout {
  sheets?: BoqSheetLayout[];
  xml?: { itemTag: string; groupTag?: string; fields: Partial<Record<BoqRole, string>>; detection: string };
}
export interface BoqPreviewItem {
  code?: string;
  description: string;
  unit?: string;
  quantity?: number;
  rate?: number;
  amount?: number;
  path: string[];
  sourceRef: string;
  chapterCode: string | null;
  subchapterCode: string | null;
  confidence: number;
}
export interface BoqPreview {
  format: "EXCEL" | "CSV" | "XML";
  layout: BoqLayout;
  warnings: string[];
  itemCount: number;
  items: BoqPreviewItem[];
}
export interface BoqDocumentRow {
  id: string;
  name: string;
  fileName: string;
  format: string;
  itemCount: number;
  totalAmount: number;
  createdAt: string;
  project: { id: string; name: string; nameAr: string; code: string };
}
export interface BoqChapterSummary extends BoqRefNode {
  count: number;
  amount: number;
  needsReview: number;
  subchapters: Array<BoqRefNode & { count: number; amount: number }>;
}
export interface BoqDocumentSummary extends BoqDocumentRow {
  layout: BoqLayout;
  warnings: string[];
  project: BoqDocumentRow["project"] & { currency: string };
  chapters: BoqChapterSummary[];
  unclassified: number;
  confidence: number[];
  validation: { validated: number; total: number; chapterAccuracy: number | null; subchapterAccuracy: number | null };
}
export interface BoqItemRow {
  id: string;
  seq: number;
  code: string | null;
  description: string;
  unit: string | null;
  quantity: number | null;
  rate: number | null;
  amount: number | null;
  sourcePath: string[];
  sourceRef: string | null;
  chapterCode: string | null;
  subchapterCode: string | null;
  autoChapterCode: string | null;
  autoSubchapterCode: string | null;
  reliability: number;
  confidence: number;
  status: "AUTO" | "CONFIRMED" | "CORRECTED";
  candidates: {
    chapters: Array<{ code: string; score: number }>;
    subchapters: Array<{ code: string; score: number }>;
    explanation: Array<{ term: string; If: number; Ip: number; Ie: number; I: number }>;
  };
}
export interface BoqSearchItem extends BoqItemRow {
  document: { id: string; name: string; project: { id: string; name: string; nameAr: string; code: string } };
}
export interface BoqSearchResult {
  page: number;
  pageSize: number;
  total: number;
  stats: {
    count: number;
    avgQuantity: number;
    avgRate: number;
    totalAmount: number;
    byUnit: Array<{
      unit: string | null;
      count: number;
      avgRate: number;
      minRate: number | null;
      maxRate: number | null;
      avgQuantity: number;
      totalQuantity: number;
      totalAmount: number;
    }>;
  };
  items: BoqSearchItem[];
}

const qs = (params: Record<string, string | number | undefined>) => {
  const p = Object.entries(params).filter(([, v]) => v !== undefined && v !== "");
  return p.length ? "?" + p.map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`).join("&") : "";
};

/** Authenticated file download (exports). */
export async function downloadFile(path: string, fallbackName: string): Promise<void> {
  const token = getToken();
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) throw new ApiError(res.status, res.statusText);
  const disp = res.headers.get("content-disposition") ?? "";
  const m = /filename\*=UTF-8''([^;]+)/.exec(disp);
  const name = m ? decodeURIComponent(m[1]!) : fallbackName;
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

/** Read a File as base64 (without the data: prefix). */
export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).replace(/^data:[^,]*,/, ""));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });
}

export const boqApi = {
  reference: () => request<BoqReference>("/boq/reference"),
  documents: () => request<BoqDocumentRow[]>("/boq/documents"),
  preview: (projectId: string, body: BoqUpload) =>
    request<BoqPreview>(`/projects/${projectId}/boq/preview`, { method: "POST", body }),
  import: (projectId: string, body: BoqUpload) =>
    request<BoqDocumentSummary>(`/projects/${projectId}/boq`, { method: "POST", body }),
  document: (id: string) => request<BoqDocumentSummary>(`/boq/documents/${id}`),
  items: (id: string, filter: { chapter?: string; maxConfidence?: number } = {}) =>
    request<BoqItemRow[]>(`/boq/documents/${id}/items${qs(filter)}`),
  place: (itemId: string, chapterCode: string, subchapterCode: string) =>
    request<BoqItemRow>(`/boq/items/${itemId}`, { method: "PATCH", body: { chapterCode, subchapterCode } }),
  confirm: (itemId: string) => request<BoqItemRow>(`/boq/items/${itemId}/confirm`, { method: "POST" }),
  confirmAll: (id: string, minConfidence = 5) =>
    request<{ confirmed: number }>(`/boq/documents/${id}/confirm`, { method: "POST", body: { minConfidence } }),
  reclassify: (id: string) =>
    request<{ reclassified: number; changed: number }>(`/boq/documents/${id}/reclassify`, { method: "POST" }),
  remove: (id: string) => request<{ deleted: boolean }>(`/boq/documents/${id}`, { method: "DELETE" }),
  search: (q: Record<string, string | number | undefined>) => request<BoqSearchResult>(`/boq/search${qs(q)}`),
  exportDocument: (id: string, format: "csv" | "xlsx" | "xml") =>
    downloadFile(`/boq/documents/${id}/export?format=${format}`, `boq.${format}`),
  exportSearch: (q: Record<string, string | number | undefined>, format: "csv" | "xlsx" | "xml") =>
    downloadFile(`/boq/search/export${qs({ ...q, format, page: undefined, pageSize: undefined })}`, `boq-search.${format}`),
};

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
