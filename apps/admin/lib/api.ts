"use client";

const BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001/api/v1";

const TOKEN_KEY = "rasid.admin.token";

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_KEY);
}
export function setToken(token: string) {
  window.localStorage.setItem(TOKEN_KEY, token);
}
export function clearToken() {
  window.localStorage.removeItem(TOKEN_KEY);
}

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

// ---- Domain types (subset needed by the admin UI) ----
export interface Project {
  id: string;
  name: string;
  nameAr: string;
  code: string;
  status: string;
  location?: string | null;
}
export interface Zone {
  id: string;
  name: string;
  nameAr: string;
  sortOrder: number;
}
export interface CrewMember {
  id: string;
  fullName: string;
  trade: string;
  badgeNo?: string | null;
  zoneId?: string | null;
}
export interface User {
  id: string;
  fullName: string;
  fullNameAr: string;
  role: string;
}
export interface Task {
  id: string;
  title: string;
  titleAr: string;
  status: "OPEN" | "DONE" | "VERIFIED";
  zone: { id: string; nameAr: string };
  assigneeId: string;
}
export interface Summary {
  zones: number;
  crew: number;
  tasks: { open: number; done: number; verified: number; total: number };
}

export const api = {
  login: (email: string, password: string) =>
    request<{ accessToken: string; user: User }>("/auth/login", {
      method: "POST",
      body: { email, password },
    }),

  projects: () => request<Project[]>("/projects"),
  createProject: (b: { name: string; nameAr: string; code: string }) =>
    request<Project>("/projects", { method: "POST", body: b }),
  project: (id: string) => request<Project>(`/projects/${id}`),
  summary: (id: string) => request<Summary>(`/projects/${id}/summary`),

  zones: (projectId: string) => request<Zone[]>(`/projects/${projectId}/zones`),
  createZone: (projectId: string, b: { name: string; nameAr: string }) =>
    request<Zone>(`/projects/${projectId}/zones`, { method: "POST", body: b }),

  crew: (projectId: string) =>
    request<CrewMember[]>(`/projects/${projectId}/crew`),
  createCrew: (
    projectId: string,
    b: { fullName: string; trade: string; zoneId?: string },
  ) => request<CrewMember>(`/projects/${projectId}/crew`, { method: "POST", body: b }),

  users: () => request<User[]>("/users"),

  tasks: (projectId: string) => request<Task[]>(`/projects/${projectId}/tasks`),
  createTask: (
    projectId: string,
    b: { title: string; titleAr: string; zoneId: string; assigneeId: string },
  ) => request<Task>(`/projects/${projectId}/tasks`, { method: "POST", body: b }),
  verifyTask: (id: string) =>
    request<Task>(`/tasks/${id}/verify`, { method: "POST" }),
};
