/* ------------------------------------------------------------------ */
/*  FindIt — shared domain types                                       */
/*  These mirror the Flask REST API contract (see src/api/client.ts).  */
/* ------------------------------------------------------------------ */

export type Role = "STUDENT" | "ADMIN";
export type ReportType = "LOST" | "FOUND";
export type ReportStatus =
  | "OPEN"
  | "MATCHED"
  | "IN_RECOVERY"
  | "RESOLVED"
  | "CLOSED"
  | "ARCHIVED";

export type RecoveryStatus =
  | "OPEN"
  | "FINDER_RESPONDED"
  | "AWAITING_DEPOSIT"
  | "ITEM_RECEIVED"
  | "READY_FOR_COLLECTION"
  | "COLLECTED"
  | "CANCELLED"
  | "REJECTED";

export type ResponseStatus = "PENDING" | "ACCEPTED" | "REJECTED" | "CASE_CREATED";
export type CctvStatus = "PENDING" | "APPROVED" | "REJECTED" | "MORE_INFO";

export interface User {
  id: string;
  name: string;
  email: string;
  rollNumber: string;
  department: string;
  role: Role;
  anonymousId: string;
  status: "ACTIVE" | "SUSPENDED";
  createdAt: string;
}

export interface Report {
  id: string;
  trackingId: string;
  type: ReportType;
  title: string;
  category: string;
  description: string;
  location: string;
  date: string; // approximate date the item was lost / found (YYYY-MM-DD)
  time?: string; // approximate time (HH:MM)
  imageUrl?: string;
  additionalInfo?: string;
  status: ReportStatus;
  reporterId: string;
  reporterAnonymousId: string;
  origin: "STUDENT" | "OFFICE";
  createdAt: string;
  updatedAt: string;
  responsesCount: number;
}

export interface FinderResponse {
  id: string;
  referenceId: string;
  reportId: string;
  finderId: string;
  finderAnonymousId: string;
  description: string;
  additionalInfo?: string;
  imageUrl?: string;
  status: ResponseStatus;
  createdAt: string;
}

export interface CaseEvent {
  id: string;
  status: string;
  label: string;
  description: string;
  actor: "Student" | "Admin" | "System";
  createdAt: string;
}

export interface RecoveryCase {
  id: string;
  trackingId: string;
  reportId: string;
  responseId?: string;
  claimId?: string;
  ownerId: string;
  finderId: string;
  status: RecoveryStatus;
  history: CaseEvent[];
  adminNotes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AppNotification {
  id: string;
  userId: string;
  type: string;
  title: string;
  message: string;
  link?: string;
  read: boolean;
  createdAt: string;
}

export interface CctvRequest {
  id: string;
  referenceId: string;
  studentId: string;
  studentName?: string;
  reportId?: string;
  location: string;
  date: string;
  timeRange: string;
  reason: string;
  status: CctvStatus;
  adminNote?: string;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  adminId: string;
  adminName: string;
  action: string;
  target: string;
  description: string;
  createdAt: string;
}

/* ------------------------- form payloads -------------------------- */

export interface ReportInput {
  type: ReportType;
  title: string;
  category: string;
  description: string;
  location: string;
  date: string;
  time?: string;
  imageUrl?: string;
  additionalInfo?: string;
}

export interface FinderResponseInput {
  description: string;
  additionalInfo?: string;
  imageUrl?: string;
}

export interface ClaimInput {
  description: string;
  evidence?: string;
}

export interface CctvInput {
  reportId?: string;
  location: string;
  date: string;
  timeRange: string;
  reason: string;
}

export interface RegisterInput {
  name: string;
  email: string;
  rollNumber: string;
  department: string;
  password: string;
}

/* --------------------------- constants ---------------------------- */

export const CATEGORIES = [
  "Electronics",
  "Bags & Wallets",
  "Stationery",
  "Clothing",
  "Accessories",
  "Documents",
  "Keys",
  "Sports & Fitness",
  "Other",
] as const;

export const LOCATIONS = [
  "Main Library",
  "Central Cafeteria",
  "Engineering Block",
  "Science Block",
  "Lecture Hall A",
  "Lecture Hall B",
  "Computer Lab 1",
  "Computer Lab 2",
  "Sports Complex",
  "Student Union",
  "Auditorium",
  "Admin Block",
  "Parking Lot",
  "Bus Stop",
  "Hostel Block",
  "Other",
] as const;

export const DEPARTMENTS = [
  "Computer Science",
  "Information Technology",
  "Electronics & Communication",
  "Mechanical Engineering",
  "Civil Engineering",
  "Electrical Engineering",
  "Business Administration",
  "Mathematics",
  "Physics",
  "Chemistry",
  "Other",
] as const;

export const RECOVERY_FLOW: { status: RecoveryStatus; label: string; hint: string }[] = [
  { status: "FINDER_RESPONDED", label: "Finder responded", hint: "A student reported finding the item" },
  { status: "AWAITING_DEPOSIT", label: "Awaiting deposit", hint: "Finder brings the item to the office" },
  { status: "ITEM_RECEIVED", label: "Received by office", hint: "Admin physically received & verified the item" },
  { status: "READY_FOR_COLLECTION", label: "Ready for collection", hint: "Owner may collect with university ID" },
  { status: "COLLECTED", label: "Collected", hint: "Item handed back to its owner" },
];

export const RECOVERY_STATUS_META: Record<RecoveryStatus, { label: string; classes: string; dot: string }> = {
  OPEN: { label: "Open", classes: "bg-sky-50 text-sky-700 border-sky-200", dot: "bg-sky-500" },
  FINDER_RESPONDED: { label: "Finder responded", classes: "bg-indigo-50 text-indigo-700 border-indigo-200", dot: "bg-indigo-500" },
  AWAITING_DEPOSIT: { label: "Awaiting deposit", classes: "bg-amber-50 text-amber-700 border-amber-200", dot: "bg-amber-500" },
  ITEM_RECEIVED: { label: "Received by office", classes: "bg-teal-50 text-teal-700 border-teal-200", dot: "bg-teal-500" },
  READY_FOR_COLLECTION: { label: "Ready for collection", classes: "bg-emerald-50 text-emerald-700 border-emerald-200", dot: "bg-emerald-500" },
  COLLECTED: { label: "Collected", classes: "bg-slate-100 text-slate-600 border-slate-200", dot: "bg-slate-400" },
  CANCELLED: { label: "Cancelled", classes: "bg-slate-100 text-slate-500 border-slate-200", dot: "bg-slate-400" },
  REJECTED: { label: "Rejected", classes: "bg-red-50 text-red-600 border-red-200", dot: "bg-red-500" },
};

export const REPORT_STATUS_META: Record<ReportStatus, { label: string; classes: string }> = {
  OPEN: { label: "Open", classes: "bg-sky-50 text-sky-700 border-sky-200" },
  MATCHED: { label: "Matched", classes: "bg-indigo-50 text-indigo-700 border-indigo-200" },
  IN_RECOVERY: { label: "In recovery", classes: "bg-amber-50 text-amber-700 border-amber-200" },
  RESOLVED: { label: "Resolved", classes: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  CLOSED: { label: "Closed", classes: "bg-slate-100 text-slate-500 border-slate-200" },
  ARCHIVED: { label: "Archived", classes: "bg-slate-100 text-slate-400 border-slate-200" },
};

/* ---------------------------- helpers ----------------------------- */

export function formatDate(iso: string): string {
  if (!iso) return "—";
  const d = new Date(iso.length <= 10 ? iso + "T00:00:00" : iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export function formatDateTime(iso: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function timeAgo(iso: string): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return "";
  const diff = Date.now() - then;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return formatDate(iso);
}

export function initials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}
