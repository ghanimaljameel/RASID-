import Constants from "expo-constants";

const BASE_URL: string =
  (Constants.expoConfig?.extra?.apiUrl as string | undefined) ??
  "http://localhost:3001/api/v1";

export interface AuthedUser {
  id: string;
  orgId: string;
  role: string;
  fullName: string;
  fullNameAr: string;
  locale: string;
}

export interface LoginResult {
  accessToken: string;
  refreshToken: string;
  user: AuthedUser;
}

export interface ZoneRef {
  id: string;
  name: string;
  nameAr: string;
}

export interface TaskItem {
  id: string;
  title: string;
  titleAr: string;
  status: "OPEN" | "DONE" | "VERIFIED";
  priority: "LOW" | "NORMAL" | "URGENT";
  zone: ZoneRef;
  dueAt: string | null;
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
  opts: { method?: string; body?: unknown; token?: string } = {},
): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    method: opts.method ?? "GET",
    headers: {
      "Content-Type": "application/json",
      ...(opts.token ? { Authorization: `Bearer ${opts.token}` } : {}),
    },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    throw new ApiError(res.status, text || res.statusText);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export interface ProjectRef {
  id: string;
  name: string;
  nameAr: string;
}
export interface ZoneRefFull {
  id: string;
  name: string;
  nameAr: string;
}
export interface DailyLog {
  id: string;
  status: "DRAFT" | "SUBMITTED" | "APPROVED" | "RETURNED";
  headcount: number;
  returnReason?: string | null;
  weather?: { tempC: number; condition: string } | null;
}
export interface Presigned {
  key: string;
  uploadUrl: string;
  expiresIn: number;
}
export interface PermitItem {
  id: string;
  number: string;
  type: string;
  status: string;
  description: string;
  zoneId: string;
}
export interface PermitEventItem {
  id: string;
  action: string;
  note?: string | null;
  at: string;
}
export interface PermitDetail extends PermitItem {
  timeline: PermitEventItem[];
}

export const api = {
  fieldLogin(phone: string, pin: string) {
    return request<LoginResult>("/auth/field-login", {
      method: "POST",
      body: { phone, pin },
    });
  },
  refresh(refreshToken: string) {
    return request<LoginResult>("/auth/refresh", {
      method: "POST",
      body: { refreshToken },
    });
  },
  myTasks(token: string) {
    return request<TaskItem[]>("/tasks/mine", { token });
  },
  completeTask(token: string, id: string) {
    return request<TaskItem>(`/tasks/${id}/complete`, { method: "POST", token });
  },

  projects(token: string) {
    return request<ProjectRef[]>("/projects", { token });
  },
  zones(token: string, projectId: string) {
    return request<ZoneRefFull[]>(`/projects/${projectId}/zones`, { token });
  },
  createLog(
    token: string,
    projectId: string,
    body: {
      zoneId: string;
      date: string;
      headcount: number;
      workDoneAr?: string;
      lat?: number;
      lng?: number;
    },
  ) {
    return request<DailyLog>(`/projects/${projectId}/daily-logs`, {
      method: "POST",
      token,
      body,
    });
  },
  submitLog(token: string, id: string) {
    return request<DailyLog>(`/daily-logs/${id}/submit`, {
      method: "POST",
      token,
    });
  },
  presign(token: string, mime: string, ext?: string) {
    return request<Presigned>("/files/presign", {
      method: "POST",
      token,
      body: { mime, ext },
    });
  },
  attachPhoto(
    token: string,
    logId: string,
    body: {
      key: string;
      mime: string;
      sizeBytes: number;
      takenAt: string;
      lat?: number;
      lng?: number;
      caption?: string;
    },
  ) {
    return request<{ id: string }>(`/daily-logs/${logId}/photos`, {
      method: "POST",
      token,
      body,
    });
  },

  /** Direct PUT of file bytes to a pre-signed URL. */
  async uploadToPresigned(uploadUrl: string, mime: string, uri: string) {
    const blob = await (await fetch(uri)).blob();
    const res = await fetch(uploadUrl, {
      method: "PUT",
      headers: { "Content-Type": mime },
      body: blob,
    });
    if (!res.ok) throw new ApiError(res.status, "upload failed");
    return blob.size;
  },

  permits(token: string, projectId: string) {
    return request<PermitItem[]>(`/projects/${projectId}/permits`, { token });
  },
  requestPermit(
    token: string,
    projectId: string,
    body: { type: string; zoneId: string; description: string; fireWatchUserId?: string },
  ) {
    return request<PermitItem>(`/projects/${projectId}/permits`, {
      method: "POST",
      token,
      body,
    });
  },
  permit(token: string, id: string) {
    return request<PermitDetail>(`/permits/${id}`, { token });
  },

  registerFcmToken(token: string, fcmToken: string) {
    return request<void>("/notifications/fcm-token", {
      method: "POST",
      token,
      body: { token: fcmToken },
    });
  },

  syncPush(token: string, ops: unknown[]) {
    return request<{ results: unknown[] }>("/sync/push", {
      method: "POST",
      token,
      body: { deviceId: "field", ops },
    });
  },
  syncPull(token: string, deviceId: string, since?: string) {
    return request<{ cursor: string; changes: Record<string, unknown[]> }>(
      "/sync/pull",
      { method: "POST", token, body: { deviceId, since } },
    );
  },
};
