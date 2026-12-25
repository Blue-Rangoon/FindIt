import axios, { type AxiosInstance } from "axios";
import type {
  AppNotification,
  AuditLog,
  CctvInput,
  CctvRequest,
  ClaimInput,
  FinderResponse,
  FinderResponseInput,
  RecoveryCase,
  RegisterInput,
  Report,
  ReportInput,
  User,
} from "../types";

/* ------------------------------------------------------------------ */
/*  Live-mode API contract for the Flask REST backend.                 */
/*                                                                     */
/*  Configure the backend origin with:                                 */
/*    VITE_API_BASE_URL=http://127.0.0.1:5000                          */
/*                                                                     */
/*  Student endpoints                                                   */
/*    POST /api/auth/register · POST /api/auth/login · POST /api/auth/logout
/*    GET  /api/auth/me · GET/POST /api/reports · GET /api/reports/mine  */
/*    GET  /api/reports/:id · GET/POST /api/reports/:id/responses        */
/*    POST /api/reports/:id/claims · GET /api/responses/mine            */
/*    GET  /api/recovery-cases · GET /api/recovery-cases/:id            */
/*    GET  /api/notifications · PATCH /api/notifications/:id/read       */
/*    POST /api/notifications/read-all · POST /api/cctv-requests        */
/*    GET  /api/cctv-requests/mine · GET /api/stats · POST /api/uploads/image
/*                                                                     */
/*  Admin endpoints (role ADMIN only, enforced by the backend)          */
/*    GET   /api/admin/stats · GET /api/admin/students                  */
/*    PATCH /api/admin/students/:id           {status}                  */
/*    GET   /api/admin/reports · PATCH /api/admin/reports/:id {status}  */
/*    POST  /api/admin/office-items                                     */
/*    GET   /api/admin/responses                                        */
/*    GET   /api/admin/recovery-cases · GET /api/admin/recovery-cases/:id*/
/*    POST  /api/admin/recovery-cases/:id/receive  {checks}  (step 1)   */
/*    POST  /api/admin/recovery-cases/:id/verify   {checks}  (step 2)   */
/*    POST  /api/admin/recovery-cases/:id/collect  {checks}  (step 3)   */
/*    POST  /api/admin/recovery-cases/:id/reject   {reason}             */
/*    POST  /api/admin/recovery-cases/:id/notes    {note}               */
/*    GET   /api/admin/cctv-requests · PATCH /api/admin/cctv-requests/:id {status, note}
/*    GET   /api/admin/audit-logs                                       */
/*                                                                     */
/*  Auth: the backend issues bearer tokens kept in localStorage         */
/*  ("findit-token") and sent as an Authorization header.              */
/* ------------------------------------------------------------------ */

export const API_BASE_URL: string =
  (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? "http://127.0.0.1:5000";

const TOKEN_KEY = "findit-token";

export const api: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 12000,
  headers: { "Content-Type": "application/json" },
});

api.interceptors.request.use((config) => {
  const token = sessionStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (error) => {
    if (error?.response?.status === 401) {
      sessionStorage.removeItem(TOKEN_KEY);
      window.dispatchEvent(new Event("findit:session-expired"));
    }
    return Promise.reject(error);
  }
);

export function storeToken(token?: string) {
  if (token) sessionStorage.setItem(TOKEN_KEY, token);
  else sessionStorage.removeItem(TOKEN_KEY);
}

/** Probe the backend. Returns true when reachable. */
export async function checkBackend(): Promise<boolean> {
  try {
    await axios.get(`${API_BASE_URL}/api/health`, { timeout: 3000 });
    return true;
  } catch {
    try {
      await axios.get(`${API_BASE_URL}/api/auth/me`, { timeout: 3000 });
      return true;
    } catch (e) {
      // A 401 means the backend IS reachable, just not authenticated.
      const status = (e as { response?: { status?: number } })?.response?.status;
      return status === 401 || status === 403;
    }
  }
}

function normalizeApiValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(normalizeApiValue);
  if (!value || typeof value !== "object") return value;

  const normalized: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value)) {
    const camelKey = key.replace(/_([a-z])/g, (_, letter: string) => letter.toUpperCase());
    normalized[camelKey] = normalizeApiValue(item);
  }

  if (typeof normalized.role === "string") normalized.role = normalized.role.toUpperCase();
  if (normalized.type && normalized.trackingId && normalized.status === "ACTIVE") normalized.status = "OPEN";
  if (normalized.type && normalized.trackingId && normalized.status === "REMOVED") normalized.status = "ARCHIVED";
  if (normalized.timeFrom && normalized.timeTo && !normalized.timeRange) {
    normalized.timeRange = `${normalized.timeFrom} – ${normalized.timeTo}`;
  }
  if (normalized.status === "INFO_REQUESTED" && normalized.timeRange) normalized.status = "MORE_INFO";
  return normalized;
}

function unwrap<T>(promise: Promise<{ data: unknown }>): Promise<T> {
  return promise.then((response) => {
    const envelope = response.data as { success?: boolean; data?: unknown };
    const payload = envelope?.success === true ? envelope.data : response.data;
    return normalizeApiValue(payload) as T;
  });
}

export function apiErrorMessage(error: unknown, fallback = "Something went wrong. Please try again."): string {
  const e = error as { response?: { data?: { message?: string; error?: string } }; message?: string };
  return e?.response?.data?.message ?? e?.response?.data?.error ?? e?.message ?? fallback;
}

/* ------------------------------ auth ------------------------------ */

export interface AuthResponse {
  user: User;
  token?: string;
  needsVerification?: boolean;
}

export const liveAuth = {
  login: (email: string, password: string) =>
    unwrap<AuthResponse>(api.post("/api/auth/login", { email, password })),
  register: (input: RegisterInput) => unwrap<AuthResponse>(api.post("/api/auth/register", input)),
  logout: () => unwrap(api.post("/api/auth/logout")),
  me: () => unwrap<User>(api.get("/api/auth/me")),
};

/* ----------------------------- reports ---------------------------- */

export interface ReportFilters {
  search?: string;
  type?: "ALL" | "LOST" | "FOUND";
  category?: string;
  location?: string;
  sort?: "newest" | "oldest";
}

export const liveReports = {
  list: (f: ReportFilters = {}) => unwrap<Report[]>(api.get("/api/reports", { params: f })),
  get: (id: string) => unwrap<Report>(api.get(`/api/reports/${id}`)),
  create: (input: ReportInput) => unwrap<Report>(api.post("/api/reports", input)),
  mine: () => unwrap<Report[]>(api.get("/api/reports/mine")),
  responses: (reportId: string) => unwrap<FinderResponse[]>(api.get(`/api/reports/${reportId}/responses`)),
  respond: (reportId: string, input: FinderResponseInput) =>
    unwrap<FinderResponse>(api.post(`/api/reports/${reportId}/responses`, input)),
  claim: (reportId: string, input: ClaimInput) =>
    unwrap<RecoveryCase>(api.post(`/api/reports/${reportId}/claims`, input)),
  myResponses: () => unwrap<FinderResponse[]>(api.get("/api/responses/mine")),
};

/* ------------------------- recovery cases ------------------------- */

export const liveCases = {
  list: () => unwrap<RecoveryCase[]>(api.get("/api/recovery-cases")),
  get: (id: string) => unwrap<RecoveryCase>(api.get(`/api/recovery-cases/${id}`)),
};

/* --------------------------- notifications ------------------------ */

export const liveNotifications = {
  list: () => unwrap<AppNotification[]>(api.get("/api/notifications")),
  markRead: (id: string) => unwrap(api.patch(`/api/notifications/${id}/read`)),
  markAllRead: () => unwrap(api.post("/api/notifications/read-all")),
};

/* ------------------------------ CCTV ------------------------------ */

export const liveCctv = {
  create: (input: CctvInput) => unwrap<CctvRequest>(api.post("/api/cctv-requests", input)),
  mine: () => unwrap<CctvRequest[]>(api.get("/api/cctv-requests/mine")),
};

/* ------------------------------ stats ----------------------------- */

export interface PlatformStats {
  totalReports: number;
  reunited: number;
  activeReports: number;
  verifiedStudents: number;
}

export const liveStats = {
  get: () => unwrap<PlatformStats>(api.get("/api/stats")),
};

/* ------------------------------ upload ---------------------------- */

export async function liveUploadImage(file: File): Promise<string> {
  const form = new FormData();
  form.append("image", file);
  const res = await unwrap<{ url: string }>(api.post("/api/uploads/image", form, {
    headers: { "Content-Type": "multipart/form-data" },
  }));
  return res.url;
}

/* ------------------------------ admin ----------------------------- */

export interface AdminStats {
  totalStudents: number;
  lostReports: number;
  foundReports: number;
  pendingResponses: number;
  openCases: number;
  awaitingReceipt: number;
  readyForCollection: number;
  pendingCctv: number;
}

export const liveAdmin = {
  stats: () => unwrap<AdminStats>(api.get("/api/admin/stats")),
  students: () => unwrap<User[]>(api.get("/api/admin/students")),
  setStudentStatus: (id: string, status: User["status"]) =>
    unwrap(api.patch(`/api/admin/students/${id}`, { status })),
  reports: () => unwrap<Report[]>(api.get("/api/admin/reports")),
  moderateReport: (id: string, status: string) => unwrap<Report>(api.patch(`/api/admin/reports/${id}`, { status })),
  createOfficeItem: (input: ReportInput) => unwrap<Report>(api.post("/api/admin/office-items", input)),
  responses: () => unwrap<FinderResponse[]>(api.get("/api/admin/responses")),
  cases: () => unwrap<RecoveryCase[]>(api.get("/api/admin/recovery-cases")),
  receiveItem: (caseId: string, checks: string[]) =>
    unwrap(api.post(`/api/admin/recovery-cases/${caseId}/receive`, { checks })),
  verifyItem: (caseId: string, checks: string[]) =>
    unwrap(api.post(`/api/admin/recovery-cases/${caseId}/verify`, { checks })),
  closeCollected: (caseId: string, checks: string[]) =>
    unwrap(api.post(`/api/admin/recovery-cases/${caseId}/collect`, { checks })),
  rejectCase: (caseId: string, reason: string) =>
    unwrap(api.post(`/api/admin/recovery-cases/${caseId}/reject`, { reason })),
  addNote: (caseId: string, note: string) => unwrap(api.post(`/api/admin/recovery-cases/${caseId}/notes`, { note })),
  cctvRequests: () => unwrap<CctvRequest[]>(api.get("/api/admin/cctv-requests")),
  updateCctv: (id: string, status: string, note?: string) =>
    unwrap<CctvRequest>(api.patch(`/api/admin/cctv-requests/${id}`, { status, note })),
  auditLogs: () => unwrap<AuditLog[]>(api.get("/api/admin/audit-logs")),
};
