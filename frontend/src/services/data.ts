/* ------------------------------------------------------------------ */
/*  Unified data service — the single gateway for every page.          */
/*                                                                     */
/*  Pages never import axios, localStorage or the demo store. Each     */
/*  function dispatches to the live Flask API (src/api/client.ts) or   */
/*  to the local demo store (src/demo/*) depending on the active mode. */
/* ------------------------------------------------------------------ */

import {
  apiErrorMessage,
  checkBackend,
  liveAdmin,
  liveAuth,
  liveCases,
  liveCctv,
  liveNotifications,
  liveReports,
  liveStats,
  liveUploadImage,
  storeToken,
  type AdminStats,
  type AuthResponse,
  type PlatformStats,
  type ReportFilters,
} from "../api/client";
import { delay, loadDB, nextSeq, nowISO, resetDB, saveDB, uid } from "../demo/store";
import {
  DEMO_ADMIN_EMAIL,
  DEMO_ADMIN_PASSWORD,
  DEMO_STUDENT_EMAIL,
  DEMO_STUDENT_PASSWORD,
  type DemoDB,
} from "../demo/seed";
import {
  RECOVERY_STATUS_META,
  type AppNotification,
  type AuditLog,
  type CaseEvent,
  type CctvInput,
  type CctvRequest,
  type CctvStatus,
  type ClaimInput,
  type FinderResponse,
  type FinderResponseInput,
  type RecoveryCase,
  type RecoveryStatus,
  type RegisterInput,
  type Report,
  type ReportInput,
  type ReportStatus,
  type User,
} from "../types";

export { apiErrorMessage };
export type { AdminStats, PlatformStats, ReportFilters };

export type Mode = "live" | "demo";
let mode: Mode = "demo";
export const getMode = (): Mode => mode;
export const isDemo = () => mode === "demo";
export function setMode(m: Mode) {
  mode = m;
}

export async function probeBackend(): Promise<boolean> {
  const ok = await checkBackend();
  setMode(ok ? "live" : "demo");
  return ok;
}

/* ============================ shared helpers ========================== */

/** Recovery stages in which the office can still receive an item from a finder. */
export const RECEIVABLE_STATUSES: RecoveryStatus[] = ["OPEN", "FINDER_RESPONDED", "AWAITING_DEPOSIT"];
/** Stages that close a case permanently. */
export const TERMINAL_STATUSES: RecoveryStatus[] = ["COLLECTED", "CANCELLED", "REJECTED"];

/** The admin account that receives office-side notifications. */
const ADMIN_USER_ID = "u-admin";
const DEMO_SESSION_KEY = "findit-demo-session-user";

const CCTV_LABEL: Record<CctvStatus, string> = {
  PENDING: "pending",
  APPROVED: "approved",
  REJECTED: "rejected",
  MORE_INFO: "marked as needing more information",
};

/** Demo-only account record: the password is stored as a salted hash, never in plain text. */
type DemoUser = User & { passwordHash?: string };

function publicUser(u: DemoUser): User {
  const copy: DemoUser = { ...u };
  delete copy.passwordHash;
  return copy;
}

async function digest(text: string): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (subtle) {
    const buf = await subtle.digest("SHA-256", new TextEncoder().encode(text));
    return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
  }
  // Fallback for non-secure contexts (demo only).
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0;
  return `fallback-${h >>> 0}`;
}

async function passwordMatches(user: DemoUser, password: string): Promise<boolean> {
  if (user.email.toLowerCase() === DEMO_STUDENT_EMAIL) return password === DEMO_STUDENT_PASSWORD;
  if (user.email.toLowerCase() === DEMO_ADMIN_EMAIL) return password === DEMO_ADMIN_PASSWORD;
  return !!user.passwordHash && (await digest(`${user.id}:${password}`)) === user.passwordHash;
}

function trackingId(prefix: string): string {
  const seq = nextSeq();
  return `${prefix}-2026-${String(seq).padStart(6, "0")}`;
}

function notify(userId: string, type: string, title: string, message: string, link?: string) {
  const db = loadDB();
  db.notifications.unshift({ id: uid("n"), userId, type, title, message, link, read: false, createdAt: nowISO() });
  saveDB(db);
}

function audit(admin: User, action: string, target: string, description: string) {
  const db = loadDB();
  db.auditLogs.unshift({
    id: uid("a"),
    adminId: admin.id,
    adminName: admin.name,
    action,
    target,
    description,
    createdAt: nowISO(),
  });
  saveDB(db);
}

function caseEvent(status: RecoveryStatus, label: string, description: string, actor: CaseEvent["actor"]): CaseEvent {
  return { id: uid("e"), status, label, description, actor, createdAt: nowISO() };
}

function checksSentence(checks: string[]): string {
  return checks.length ? ` Checks confirmed: ${checks.join("; ")}.` : "";
}

function requireCase(db: DemoDB, id: string): RecoveryCase {
  const c = db.cases.find((x) => x.id === id);
  if (!c) throw new Error("Recovery case not found.");
  return c;
}

function requireStage(c: RecoveryCase, allowed: RecoveryStatus[], action: string) {
  if (!allowed.includes(c.status)) {
    throw new Error(`Cannot ${action} while the case is “${RECOVERY_STATUS_META[c.status].label}”.`);
  }
}

function setReportStatus(db: DemoDB, reportId: string, status: ReportStatus) {
  const r = db.reports.find((x) => x.id === reportId);
  if (r) {
    r.status = status;
    r.updatedAt = nowISO();
  }
}

/* ================================ AUTH ================================ */

export async function login(email: string, password: string): Promise<User> {
  if (!isDemo()) {
    const res: AuthResponse = await liveAuth.login(email, password);
    storeToken(res.token);
    return res.user;
  }
  await delay(500);
  const db = loadDB();
  const user = db.users.find((u) => u.email.toLowerCase() === email.toLowerCase()) as DemoUser | undefined;
  if (!user || !(await passwordMatches(user, password))) {
    throw new Error("Invalid email or password. Please try again.");
  }
  if (user.status === "SUSPENDED") throw new Error("This account has been suspended. Contact the Lost & Found office.");
  sessionStorage.setItem(DEMO_SESSION_KEY, user.id);
  return publicUser(user);
}

export async function register(input: RegisterInput): Promise<User> {
  if (!isDemo()) {
    const res: AuthResponse = await liveAuth.register(input);
    storeToken(res.token);
    return res.user;
  }
  await delay(600);
  const db = loadDB();
  if (db.users.some((u) => u.email.toLowerCase() === input.email.toLowerCase())) {
    throw new Error("An account with this email already exists.");
  }
  const id = uid("u");
  const user: DemoUser = {
    id,
    name: input.name,
    email: input.email,
    rollNumber: input.rollNumber,
    department: input.department,
    role: "STUDENT", // role is never selectable by the user
    anonymousId: `STU-${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
    status: "ACTIVE",
    createdAt: nowISO(),
    passwordHash: await digest(`${id}:${input.password}`),
  };
  db.users.push(user);
  saveDB(db);
  sessionStorage.setItem(DEMO_SESSION_KEY, id);
  return publicUser(user);
}

export async function logout(): Promise<void> {
  if (!isDemo()) {
    try {
      await liveAuth.logout();
    } catch {
      /* the session may already be gone on the server */
    }
    storeToken(undefined);
    return;
  }
  sessionStorage.removeItem(DEMO_SESSION_KEY);
}

export async function fetchSessionUser(): Promise<User | null> {
  if (!isDemo()) {
    try {
      return await liveAuth.me();
    } catch {
      return null;
    }
  }
  const db = loadDB();
  const sessionUserId = sessionStorage.getItem(DEMO_SESSION_KEY);
  const u = db.users.find((x) => x.id === sessionUserId) as DemoUser | undefined;
  return u ? publicUser(u) : null;
}

/** Restores the bundled sample dataset (offline mode only). */
export function resetDemoData() {
  resetDB();
  sessionStorage.removeItem(DEMO_SESSION_KEY);
}

/* ============================== REPORTS ============================== */

export async function fetchReports(f: ReportFilters = {}): Promise<Report[]> {
  if (!isDemo()) return liveReports.list(f);
  await delay(300);
  const db = loadDB();
  let list = db.reports.filter((r) => r.status !== "ARCHIVED");
  if (f.type && f.type !== "ALL") list = list.filter((r) => r.type === f.type);
  if (f.category) list = list.filter((r) => r.category === f.category);
  if (f.location) list = list.filter((r) => r.location === f.location);
  if (f.search) {
    const q = f.search.toLowerCase();
    list = list.filter(
      (r) =>
        r.title.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        r.location.toLowerCase().includes(q) ||
        r.trackingId.toLowerCase().includes(q)
    );
  }
  return [...list].sort((a, b) =>
    f.sort === "oldest" ? a.createdAt.localeCompare(b.createdAt) : b.createdAt.localeCompare(a.createdAt)
  );
}

export async function fetchReport(id: string): Promise<Report | null> {
  if (!isDemo()) return liveReports.get(id);
  await delay(250);
  return loadDB().reports.find((r) => r.id === id) ?? null;
}

export async function createReport(input: ReportInput, user: User): Promise<Report> {
  if (!isDemo()) return liveReports.create(input);
  await delay(600);
  const db = loadDB();
  const report: Report = {
    id: uid("r"),
    trackingId: trackingId("FND"),
    ...input,
    status: "OPEN",
    reporterId: user.id,
    reporterAnonymousId: user.anonymousId,
    origin: "STUDENT",
    createdAt: nowISO(),
    updatedAt: nowISO(),
    responsesCount: 0,
  };
  db.reports.unshift(report);
  saveDB(db);
  return report;
}

export async function fetchMyReports(userId: string, type?: "LOST" | "FOUND"): Promise<Report[]> {
  if (!isDemo()) {
    const all = await liveReports.mine();
    return type ? all.filter((r) => r.type === type) : all;
  }
  await delay(250);
  return loadDB()
    .reports.filter((r) => r.reporterId === userId && (!type || r.type === type))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/* ========================= FINDER RESPONSES & CLAIMS ================== */

export async function fetchResponses(reportId: string): Promise<FinderResponse[]> {
  if (!isDemo()) return liveReports.responses(reportId);
  await delay(250);
  return loadDB()
    .responses.filter((r) => r.reportId === reportId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function submitFinderResponse(
  reportId: string,
  input: FinderResponseInput,
  user: User
): Promise<FinderResponse> {
  if (!isDemo()) return liveReports.respond(reportId, input);
  await delay(600);
  const db = loadDB();
  const report = db.reports.find((r) => r.id === reportId);
  if (!report) throw new Error("Report not found.");
  if (report.reporterId === user.id) throw new Error("You cannot respond to your own report.");

  const response: FinderResponse = {
    id: uid("fr"),
    referenceId: trackingId("RSP"),
    reportId,
    finderId: user.id,
    finderAnonymousId: user.anonymousId,
    ...input,
    status: "CASE_CREATED",
    createdAt: nowISO(),
  };
  db.responses.unshift(response);

  const recoveryCase: RecoveryCase = {
    id: uid("c"),
    trackingId: trackingId("RCV"),
    reportId,
    responseId: response.id,
    ownerId: report.reporterId,
    finderId: user.id,
    status: "AWAITING_DEPOSIT",
    history: [
      caseEvent("FINDER_RESPONDED", "Finder responded", `A student submitted a finder response for report ${report.trackingId}.`, "Student"),
      caseEvent("AWAITING_DEPOSIT", "Awaiting deposit", "Finder asked to bring the item to the Lost & Found office (Admin Block, Room 104).", "System"),
    ],
    createdAt: nowISO(),
    updatedAt: nowISO(),
  };
  db.cases.unshift(recoveryCase);
  report.responsesCount += 1;
  report.status = "IN_RECOVERY";
  report.updatedAt = nowISO();
  saveDB(db);

  notify(report.reporterId, "FINDER_RESPONSE", "Finder response received",
    `A student responded to your lost report “${report.title}”.`, `/app/recovery/${recoveryCase.id}`);
  notify(user.id, "DEPOSIT_INSTRUCTIONS", "Deposit instructions",
    `Thank you for responding. Please bring the item to the Lost & Found office (Admin Block, Room 104) between 9 AM and 4 PM. Your recovery case is ${recoveryCase.trackingId}.`,
    `/app/recovery/${recoveryCase.id}`);
  notify(ADMIN_USER_ID, "FINDER_RESPONSE", "Finder response awaiting receipt",
    `${user.name} (${user.anonymousId}) responded to ${report.trackingId} “${report.title}”. Confirm receipt when the item is deposited.`,
    `/admin/cases/${recoveryCase.id}`);
  return response;
}

export async function submitClaim(reportId: string, input: ClaimInput, user: User): Promise<RecoveryCase> {
  if (!isDemo()) return liveReports.claim(reportId, input);
  await delay(600);
  const db = loadDB();
  const report = db.reports.find((r) => r.id === reportId);
  if (!report) throw new Error("Report not found.");
  if (report.reporterId === user.id) throw new Error("You cannot claim your own report.");

  const recoveryCase: RecoveryCase = {
    id: uid("c"),
    trackingId: trackingId("RCV"),
    reportId,
    claimId: uid("cl"),
    ownerId: user.id,
    finderId: report.reporterId,
    status: "OPEN",
    history: [
      caseEvent("OPEN", "Claim submitted", `${user.name} (${user.anonymousId}) claimed ownership. Evidence: ${input.evidence || "not provided"}`, "Student"),
    ],
    createdAt: nowISO(),
    updatedAt: nowISO(),
  };
  db.cases.unshift(recoveryCase);
  report.status = "IN_RECOVERY";
  report.updatedAt = nowISO();
  saveDB(db);

  notify(report.reporterId, "CLAIM_SUBMITTED", "Ownership claim submitted",
    `${user.name} claims the item you found (“${report.title}”). The office will review the claim.`, `/app/recovery/${recoveryCase.id}`);
  notify(user.id, "CLAIM_UPDATE", "Claim submitted",
    "Your ownership claim has been received and is awaiting office review.", `/app/recovery/${recoveryCase.id}`);
  notify(ADMIN_USER_ID, "CLAIM_SUBMITTED", "Ownership claim awaiting review",
    `${user.name} (${user.anonymousId}) claims the item on ${report.trackingId} “${report.title}”. Confirm receipt and verify the evidence.`,
    `/admin/cases/${recoveryCase.id}`);
  return recoveryCase;
}

export async function fetchMyResponses(userId: string): Promise<FinderResponse[]> {
  if (!isDemo()) return liveReports.myResponses();
  await delay(250);
  return loadDB()
    .responses.filter((r) => r.finderId === userId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function fetchResponsesToMyReports(userId: string): Promise<FinderResponse[]> {
  if (!isDemo()) {
    const mine = await liveReports.mine();
    const all: FinderResponse[] = [];
    for (const r of mine) all.push(...(await liveReports.responses(r.id)));
    return all;
  }
  await delay(250);
  const db = loadDB();
  const ids = new Set(db.reports.filter((r) => r.reporterId === userId).map((r) => r.id));
  return db.responses
    .filter((r) => ids.has(r.reportId))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/* ============================ RECOVERY CASES ========================== */

export async function fetchCases(userId: string): Promise<RecoveryCase[]> {
  if (!isDemo()) return liveCases.list();
  await delay(250);
  return loadDB()
    .cases.filter((c) => c.ownerId === userId || c.finderId === userId)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function fetchCase(id: string): Promise<RecoveryCase | null> {
  if (!isDemo()) return liveCases.get(id);
  await delay(250);
  return loadDB().cases.find((c) => c.id === id) ?? null;
}

/* ============================== NOTIFICATIONS ========================= */

export async function fetchNotifications(userId: string): Promise<AppNotification[]> {
  if (!isDemo()) return liveNotifications.list();
  await delay(200);
  return loadDB()
    .notifications.filter((n) => n.userId === userId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function markNotificationRead(id: string): Promise<void> {
  if (!isDemo()) {
    await liveNotifications.markRead(id);
    return;
  }
  const db = loadDB();
  const n = db.notifications.find((x) => x.id === id);
  if (n) {
    n.read = true;
    saveDB(db);
  }
}

export async function markAllNotificationsRead(userId: string): Promise<void> {
  if (!isDemo()) {
    await liveNotifications.markAllRead();
    return;
  }
  const db = loadDB();
  db.notifications.forEach((n) => {
    if (n.userId === userId) n.read = true;
  });
  saveDB(db);
}

/* ================================ CCTV ================================ */

export async function submitCctvRequest(input: CctvInput, user: User): Promise<CctvRequest> {
  if (!isDemo()) return liveCctv.create(input);
  await delay(500);
  const db = loadDB();
  const req: CctvRequest = {
    id: uid("cv"),
    referenceId: trackingId("CCTV"),
    studentId: user.id,
    studentName: user.name,
    ...input,
    status: "PENDING",
    createdAt: nowISO(),
  };
  db.cctvRequests.unshift(req);
  saveDB(db);
  notify(ADMIN_USER_ID, "CCTV_REQUEST", "New CCTV review request",
    `${user.name} (${user.anonymousId}) requested footage review for ${input.location} on ${input.date} (${input.timeRange}).`,
    "/admin/cctv");
  return req;
}

export async function fetchMyCctvRequests(userId: string): Promise<CctvRequest[]> {
  if (!isDemo()) return liveCctv.mine();
  await delay(200);
  return loadDB().cctvRequests.filter((c) => c.studentId === userId);
}

/* ================================ STATS & UPLOAD ======================= */

export async function fetchPlatformStats(): Promise<PlatformStats> {
  if (!isDemo()) {
    try {
      return await liveStats.get();
    } catch {
      const reports = await liveReports.list();
      return {
        totalReports: reports.length,
        reunited: reports.filter((r) => r.status === "RESOLVED").length,
        activeReports: reports.filter((r) => r.status === "OPEN" || r.status === "IN_RECOVERY").length,
        verifiedStudents: 0,
      };
    }
  }
  await delay(300);
  const db = loadDB();
  return {
    totalReports: db.reports.length,
    reunited: db.cases.filter((c) => c.status === "COLLECTED").length,
    activeReports: db.reports.filter((r) => r.status === "OPEN" || r.status === "IN_RECOVERY").length,
    verifiedStudents: db.users.filter((u) => u.role === "STUDENT").length,
  };
}

export async function uploadImage(file: File): Promise<string> {
  if (!isDemo()) return liveUploadImage(file);
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error("Could not read the selected image."));
    reader.readAsDataURL(file);
  });
}

/* ================================ ADMIN: READS ======================== */

/** Students only (admin directory). */
export async function fetchStudents(): Promise<User[]> {
  if (!isDemo()) return liveAdmin.students();
  await delay(250);
  return loadDB()
    .users.filter((u) => u.role === "STUDENT")
    .map((u) => publicUser(u as DemoUser));
}

async function fetchAllReports(): Promise<Report[]> {
  if (!isDemo()) return liveAdmin.reports();
  await delay(200);
  return [...loadDB().reports].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

async function fetchAllResponses(): Promise<FinderResponse[]> {
  if (!isDemo()) return liveAdmin.responses();
  await delay(200);
  return [...loadDB().responses].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

async function fetchAllCases(): Promise<RecoveryCase[]> {
  if (!isDemo()) return liveAdmin.cases();
  await delay(200);
  return [...loadDB().cases].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

/** Reports with the reporter's full identity attached (admin only). */
export interface AdminReportRow extends Report {
  reporter?: User;
}

export async function fetchAdminReports(): Promise<AdminReportRow[]> {
  const [reports, students] = await Promise.all([fetchAllReports(), fetchStudents()]);
  const users = new Map<string, User>(students.map((s) => [s.id, s] as [string, User]));
  return reports.map((r) => ({ ...r, reporter: users.get(r.reporterId) }));
}

/** Finder responses with finder identity, report and case link attached. */
export interface AdminResponseRow extends FinderResponse {
  finder?: User;
  owner?: User;
  report?: Report;
  caseId?: string;
}

export async function fetchAdminResponses(): Promise<AdminResponseRow[]> {
  const [responses, reports, students, cases] = await Promise.all([
    fetchAllResponses(),
    fetchAllReports(),
    fetchStudents(),
    fetchAllCases(),
  ]);
  const users = new Map<string, User>(students.map((s) => [s.id, s] as [string, User]));
  const byReport = new Map<string, Report>(reports.map((r) => [r.id, r] as [string, Report]));
  const caseByResponse = new Map<string, string>(
    cases.filter((c) => c.responseId).map((c) => [c.responseId as string, c.id] as [string, string])
  );
  return responses.map((r) => {
    const report = byReport.get(r.reportId);
    return {
      ...r,
      finder: users.get(r.finderId),
      owner: report ? users.get(report.reporterId) : undefined,
      report,
      caseId: caseByResponse.get(r.id),
    };
  });
}

/** Recovery cases with owner, finder and report identities attached. */
export interface AdminCaseRow extends RecoveryCase {
  owner?: User;
  finder?: User;
  report?: Report;
}

export async function fetchAdminCases(): Promise<AdminCaseRow[]> {
  const [cases, reports, students] = await Promise.all([fetchAllCases(), fetchAllReports(), fetchStudents()]);
  const users = new Map<string, User>(students.map((s) => [s.id, s] as [string, User]));
  const byReport = new Map<string, Report>(reports.map((r) => [r.id, r] as [string, Report]));
  return cases.map((c) => ({
    ...c,
    owner: users.get(c.ownerId),
    finder: users.get(c.finderId),
    report: byReport.get(c.reportId),
  }));
}

export async function fetchAdminCase(id: string): Promise<AdminCaseRow | null> {
  const all = await fetchAdminCases();
  return all.find((c) => c.id === id) ?? null;
}

/** CCTV requests with the requesting student's identity attached. */
export interface AdminCctvRow extends CctvRequest {
  student?: User;
  report?: Report;
}

export async function fetchAdminCctv(): Promise<AdminCctvRow[]> {
  if (!isDemo()) {
    const [requests, students] = await Promise.all([liveAdmin.cctvRequests(), fetchStudents()]);
    const users = new Map<string, User>(students.map((s) => [s.id, s] as [string, User]));
    return requests.map((r) => ({ ...r, student: users.get(r.studentId) }));
  }
  await delay(200);
  const db = loadDB();
  const users = new Map<string, User>(
    db.users.filter((u) => u.role === "STUDENT").map((u) => [u.id, publicUser(u as DemoUser)] as [string, User])
  );
  return [...db.cctvRequests]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((r) => ({ ...r, student: users.get(r.studentId) }));
}

export async function fetchAuditLogs(): Promise<AuditLog[]> {
  if (!isDemo()) return liveAdmin.auditLogs();
  await delay(200);
  return [...loadDB().auditLogs].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function fetchAdminStats(): Promise<AdminStats> {
  if (!isDemo()) return liveAdmin.stats();
  await delay(250);
  const db = loadDB();
  const openResponseIds = new Set(
    db.cases.filter((c) => !TERMINAL_STATUSES.includes(c.status)).map((c) => c.responseId ?? "")
  );
  return {
    totalStudents: db.users.filter((u) => u.role === "STUDENT").length,
    lostReports: db.reports.filter((r) => r.type === "LOST").length,
    foundReports: db.reports.filter((r) => r.type === "FOUND").length,
    pendingResponses: db.responses.filter((r) => openResponseIds.has(r.id)).length,
    openCases: db.cases.filter((c) => !TERMINAL_STATUSES.includes(c.status)).length,
    awaitingReceipt: db.cases.filter((c) => RECEIVABLE_STATUSES.includes(c.status)).length,
    readyForCollection: db.cases.filter((c) => c.status === "READY_FOR_COLLECTION").length,
    pendingCctv: db.cctvRequests.filter((c) => c.status === "PENDING").length,
  };
}

/* ============================ ADMIN: ACTIONS ========================== */

export async function adminModerateReport(id: string, status: ReportStatus, admin: User): Promise<void> {
  if (!isDemo()) {
    await liveAdmin.moderateReport(id, status);
    return;
  }
  await delay(300);
  const db = loadDB();
  const report = db.reports.find((r) => r.id === id);
  if (!report) throw new Error("Report not found.");
  report.status = status;
  report.updatedAt = nowISO();
  saveDB(db);
  audit(admin, "REPORT_MODERATED", report.trackingId, `Report ${report.trackingId} set to ${status}.`);
}

/**
 * Step 1 — the office ticks that it physically received the item from the finder.
 * The finder is notified; the owner is NOT notified yet (verification comes first).
 */
export async function adminReceiveItem(caseId: string, admin: User, checks: string[]): Promise<void> {
  if (!isDemo()) {
    await liveAdmin.receiveItem(caseId, checks);
    return;
  }
  await delay(400);
  const db = loadDB();
  const c = requireCase(db, caseId);
  requireStage(c, RECEIVABLE_STATUSES, "receive the item");
  c.status = "ITEM_RECEIVED";
  c.updatedAt = nowISO();
  c.history.push(
    caseEvent("ITEM_RECEIVED", "Item received from finder",
      `Admin physically received the item from the finder.${checksSentence(checks)}`, "Admin")
  );
  saveDB(db);
  audit(admin, "ITEM_RECEIVED", c.trackingId, `Received item from finder for ${c.trackingId}.`);
  notify(c.finderId, "ITEM_RECEIVED", "Office received your item",
    "Thank you. The office has received the item and is verifying it against the owner's lost report. You will be notified of the next step.",
    `/app/recovery/${c.id}`);
}

/**
 * Step 2 — the office verifies the received item against the lost report.
 * When confirmed as the exact item, the owner is notified: "ready for collection".
 */
export async function adminVerifyItem(caseId: string, admin: User, checks: string[]): Promise<void> {
  if (!isDemo()) {
    await liveAdmin.verifyItem(caseId, checks);
    return;
  }
  await delay(400);
  const db = loadDB();
  const c = requireCase(db, caseId);
  requireStage(c, ["ITEM_RECEIVED"], "verify the item");
  c.status = "READY_FOR_COLLECTION";
  c.updatedAt = nowISO();
  c.history.push(
    caseEvent("READY_FOR_COLLECTION", "Ready for collection",
      `Admin confirmed this is the exact item from the lost report.${checksSentence(checks)} Owner notified to collect with a university ID.`,
      "Admin")
  );
  saveDB(db);
  audit(admin, "ITEM_VERIFIED", c.trackingId, `Verified item matches the lost report for ${c.trackingId}. Owner notified.`);
  notify(c.ownerId, "READY_FOR_COLLECTION", "Your item is ready for collection",
    `Your item has been received and verified at the Lost & Found office (Admin Block, Room 104). Bring your university ID to collect it. Case ${c.trackingId}.`,
    `/app/recovery/${c.id}`);
  notify(c.finderId, "ITEM_VERIFIED", "Item verified",
    "The office verified the item and notified the owner to collect it. Thank you for returning it through FindIt.",
    `/app/recovery/${c.id}`);
}

/** Rejects a case at any active stage (item not received, not the exact item, or invalid claim). */
export async function adminRejectCase(caseId: string, admin: User, reason: string): Promise<void> {
  if (!reason.trim()) throw new Error("A reason is required to reject a case.");
  if (!isDemo()) {
    await liveAdmin.rejectCase(caseId, reason);
    return;
  }
  await delay(400);
  const db = loadDB();
  const c = requireCase(db, caseId);
  if (TERMINAL_STATUSES.includes(c.status)) throw new Error("This case is already closed.");
  c.status = "REJECTED";
  c.adminNotes = reason;
  c.updatedAt = nowISO();
  c.history.push(caseEvent("REJECTED", "Case rejected", reason, "Admin"));
  setReportStatus(db, c.reportId, "OPEN");
  saveDB(db);
  audit(admin, "CASE_REJECTED", c.trackingId, `Rejected ${c.trackingId}: ${reason}`);
  notify(c.ownerId, "CASE_REJECTED", "Recovery case rejected",
    `The office could not confirm this item for your case. Reason: ${reason}`, `/app/recovery/${c.id}`);
  notify(c.finderId, "CASE_REJECTED", "Recovery case rejected",
    `The office could not verify the item you deposited. Reason: ${reason}`, `/app/recovery/${c.id}`);
}

/**
 * Step 3 — the owner has collected the item. Closes the case with the
 * "Collected - handed item back to owner" record.
 */
export async function adminCloseCollected(caseId: string, admin: User, checks: string[]): Promise<void> {
  if (!isDemo()) {
    await liveAdmin.closeCollected(caseId, checks);
    return;
  }
  await delay(400);
  const db = loadDB();
  const c = requireCase(db, caseId);
  requireStage(c, ["READY_FOR_COLLECTION"], "close the case");
  c.status = "COLLECTED";
  c.updatedAt = nowISO();
  c.history.push(
    caseEvent("COLLECTED", "Collected - handed item back to owner",
      `Admin handed the item back to its owner.${checksSentence(checks)} Case closed.`, "Admin")
  );
  setReportStatus(db, c.reportId, "RESOLVED");
  saveDB(db);
  audit(admin, "COLLECTION_CONFIRMED", c.trackingId, `Collected - handed item back to owner (${c.trackingId}).`);
  notify(c.ownerId, "CASE_COMPLETED", "Recovery case completed",
    `Your item was handed back to you. Case ${c.trackingId} is now closed.`, `/app/recovery/${c.id}`);
  notify(c.finderId, "CASE_COMPLETED", "Recovery case completed",
    `The owner collected the item. Case ${c.trackingId} is now closed. Thank you.`, `/app/recovery/${c.id}`);
}

export async function adminAddNote(caseId: string, note: string, admin: User): Promise<void> {
  if (!isDemo()) {
    await liveAdmin.addNote(caseId, note);
    return;
  }
  await delay(250);
  const db = loadDB();
  const c = requireCase(db, caseId);
  c.adminNotes = note;
  c.updatedAt = nowISO();
  c.history.push(caseEvent(c.status, "Admin note", note, "Admin"));
  saveDB(db);
  audit(admin, "CASE_NOTE", c.trackingId, `Added a note to ${c.trackingId}.`);
}

export async function createOfficeItem(input: ReportInput, admin: User): Promise<Report> {
  if (!isDemo()) return liveAdmin.createOfficeItem(input);
  await delay(500);
  const db = loadDB();
  const report: Report = {
    id: uid("r"),
    trackingId: trackingId("FND"),
    ...input,
    type: "FOUND",
    status: "OPEN",
    reporterId: admin.id,
    reporterAnonymousId: admin.anonymousId,
    origin: "OFFICE",
    createdAt: nowISO(),
    updatedAt: nowISO(),
    responsesCount: 0,
  };
  db.reports.unshift(report);
  saveDB(db);
  audit(admin, "OFFICE_ITEM_REGISTERED", report.trackingId, `Registered office-found item “${report.title}”.`);
  return report;
}

export async function adminDecideCctv(id: string, status: CctvStatus, note: string, admin: User): Promise<void> {
  if (!isDemo()) {
    await liveAdmin.updateCctv(id, status, note);
    return;
  }
  await delay(400);
  const db = loadDB();
  const req = db.cctvRequests.find((c) => c.id === id);
  if (!req) throw new Error("CCTV request not found.");
  req.status = status;
  req.adminNote = note || undefined;
  saveDB(db);
  audit(admin, "CCTV_DECISION", req.referenceId, `${req.referenceId} ${CCTV_LABEL[status]}.${note ? ` Note: ${note}` : ""}`);
  notify(req.studentId, "CCTV_UPDATE", "CCTV request update",
    `Your CCTV request ${req.referenceId} was ${CCTV_LABEL[status]}.${note ? ` Office note: ${note}` : ""} Footage is reviewed by the office and is never shared with students.`,
    "/app/profile");
}

export async function adminSetStudentStatus(userId: string, status: User["status"], admin: User): Promise<void> {
  if (!isDemo()) {
    await liveAdmin.setStudentStatus(userId, status);
    return;
  }
  await delay(300);
  const db = loadDB();
  const u = db.users.find((x) => x.id === userId);
  if (!u) throw new Error("Student not found.");
  u.status = status;
  saveDB(db);
  audit(admin, status === "SUSPENDED" ? "STUDENT_SUSPENDED" : "STUDENT_REACTIVATED", u.anonymousId,
    `${status === "SUSPENDED" ? "Suspended" : "Reactivated"} account ${u.email}.`);
}
