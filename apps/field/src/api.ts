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

export const api = {
  fieldLogin(phone: string, pin: string) {
    return request<LoginResult>("/auth/field-login", {
      method: "POST",
      body: { phone, pin },
    });
  },
  myTasks(token: string) {
    return request<TaskItem[]>("/tasks/mine", { token });
  },
  completeTask(token: string, id: string) {
    return request<TaskItem>(`/tasks/${id}/complete`, {
      method: "POST",
      token,
    });
  },
};
