import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Badge, PageHeader, RecoveryBadge, SkeletonRows, StatCard, TypeBadge } from "../../components/ui";
import { useToast } from "../../context/AppContext";
import {
  apiErrorMessage,
  fetchAdminCases,
  fetchAdminReports,
  fetchAdminStats,
  fetchAuditLogs,
  type AdminCaseRow,
  type AdminReportRow,
  type AdminStats,
} from "../../services/data";
import { REPORT_STATUS_META, timeAgo, type AuditLog, type RecoveryStatus } from "../../types";
import { PersonCell, TableShell, tdCls, thCls } from "./adminShared";

const PIPELINE: { status: RecoveryStatus; label: string }[] = [
  { status: "OPEN", label: "Claim open" },
  { status: "FINDER_RESPONDED", label: "Finder responded" },
  { status: "AWAITING_DEPOSIT", label: "Awaiting receipt" },
  { status: "ITEM_RECEIVED", label: "Verification" },
  { status: "READY_FOR_COLLECTION", label: "Ready for collection" },
  { status: "COLLECTED", label: "Collected" },
  { status: "REJECTED", label: "Rejected" },
];

export default function AdminOverview() {
  const { push } = useToast();
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [cases, setCases] = useState<AdminCaseRow[]>([]);
  const [reports, setReports] = useState<AdminReportRow[]>([]);
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let live = true;
    Promise.all([fetchAdminStats(), fetchAdminCases(), fetchAdminReports(), fetchAuditLogs()])
      .then(([s, c, r, l]) => {
        if (!live) return;
        setStats(s);
        setCases(c);
        setReports(r);
        setLogs(l);
      })
      .catch((e) => live && push("error", "Could not load overview", apiErrorMessage(e)))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [push]);

  const count = (s: RecoveryStatus) => cases.filter((c) => c.status === s).length;
  const tasks = [
    { label: "Items awaiting receipt from finder", value: stats?.awaitingReceipt ?? 0, to: "/admin/receipts", icon: "bi-box-arrow-in-down" },
    { label: "Items to verify against lost report", value: count("ITEM_RECEIVED"), to: "/admin/verification", icon: "bi-patch-check" },
    { label: "Items ready for collection", value: stats?.readyForCollection ?? 0, to: "/admin/collections", icon: "bi-bag-check" },
    { label: "Pending CCTV requests", value: stats?.pendingCctv ?? 0, to: "/admin/cctv", icon: "bi-camera-video" },
  ];

  return (
    <div className="animate-rise">
      <PageHeader title="Admin overview" subtitle="Lost & found operations, handovers and student requests at a glance." />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard icon="bi-mortarboard" label="Total students" value={loading ? "—" : stats?.totalStudents ?? 0} to="/admin/students" />
        <StatCard icon="bi-search" label="Lost reports" value={loading ? "—" : stats?.lostReports ?? 0} tone="red" to="/admin/reports" />
        <StatCard icon="bi-box-seam" label="Found reports" value={loading ? "—" : stats?.foundReports ?? 0} tone="green" to="/admin/reports" />
        <StatCard icon="bi-reply-all" label="Pending finder responses" value={loading ? "—" : stats?.pendingResponses ?? 0} tone="amber" to="/admin/responses" />
        <StatCard icon="bi-diagram-3" label="Open recovery cases" value={loading ? "—" : stats?.openCases ?? 0} to="/admin/cases" />
        <StatCard icon="bi-box-arrow-in-down" label="Awaiting physical receipt" value={loading ? "—" : stats?.awaitingReceipt ?? 0} tone="amber" to="/admin/receipts" />
        <StatCard icon="bi-bag-check" label="Ready for collection" value={loading ? "—" : stats?.readyForCollection ?? 0} tone="green" to="/admin/collections" />
        <StatCard icon="bi-camera-video" label="Pending CCTV requests" value={loading ? "—" : stats?.pendingCctv ?? 0} tone="red" to="/admin/cctv" />
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-3">
        <section className="rounded-xl border border-line bg-surface p-5">
          <h2 className="text-base font-bold text-ink">Pending tasks</h2>
          <ul className="mt-4 space-y-2.5">
            {tasks.map((t) => (
              <li key={t.label}>
                <Link to={t.to} className="flex items-center gap-3 rounded-lg border border-line p-3 transition-colors hover:border-brand/40">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand-dark">
                    <i className={`bi ${t.icon}`} />
                  </span>
                  <span className="flex-1 text-sm font-semibold text-ink">{t.label}</span>
                  <Badge className={t.value > 0 ? "border-amber-200 bg-amber-50 text-amber-700" : "border-line bg-cloud text-muted"}>{t.value}</Badge>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-xl border border-line bg-surface p-5">
          <h2 className="text-base font-bold text-ink">Recovery pipeline</h2>
          <ul className="mt-4 space-y-3">
            {PIPELINE.map((p) => {
              const n = count(p.status);
              const pct = cases.length ? Math.round((n / cases.length) * 100) : 0;
              return (
                <li key={p.status}>
                  <div className="flex items-center justify-between text-sm">
                    <RecoveryBadge status={p.status} />
                    <span className="font-semibold text-ink">{n}</span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-cloud">
                    <div className="h-full rounded-full bg-brand" style={{ width: `${pct}%` }} />
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="mt-4 text-xs text-muted">{cases.length} recovery case{cases.length === 1 ? "" : "s"} in total</p>
        </section>

        <section className="rounded-xl border border-line bg-surface p-5">
          <h2 className="text-base font-bold text-ink">Recent activity</h2>
          {loading ? (
            <div className="mt-4"><SkeletonRows count={4} /></div>
          ) : logs.length === 0 ? (
            <p className="mt-4 text-sm text-muted">No administrative activity recorded yet.</p>
          ) : (
            <ul className="mt-4 divide-y divide-line">
              {logs.slice(0, 6).map((l) => (
                <li key={l.id} className="py-3">
                  <p className="text-sm font-semibold text-ink">{l.action.replace(/_/g, " ").toLowerCase()}</p>
                  <p className="line-clamp-2 text-xs text-muted">{l.description}</p>
                  <p className="mt-0.5 text-xs text-muted">{l.adminName} · {timeAgo(l.createdAt)}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="mt-8">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-bold text-ink">Latest reports</h2>
          <Link to="/admin/reports" className="text-sm font-semibold text-brand-dark hover:underline">View all reports</Link>
        </div>
        {loading ? (
          <SkeletonRows count={3} />
        ) : (
          <TableShell>
            <table className="w-full min-w-[760px]">
              <thead className="border-b border-line">
                <tr>
                  <th className={thCls}>Item</th>
                  <th className={thCls}>Type</th>
                  <th className={thCls}>Reporter (identity)</th>
                  <th className={thCls}>Location</th>
                  <th className={thCls}>Status</th>
                  <th className={thCls}>Reported</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {reports.slice(0, 5).map((r) => (
                  <tr key={r.id} className="hover:bg-cloud/60">
                    <td className={tdCls}>
                      <span className="block max-w-[220px] truncate font-semibold text-ink">{r.title}</span>
                      <span className="text-xs text-muted">{r.trackingId}</span>
                    </td>
                    <td className={tdCls}><TypeBadge type={r.type} /></td>
                    <td className={tdCls}>
                      <PersonCell person={r.reporter} fallback={r.origin === "OFFICE" ? "Lost & Found Office" : r.reporterAnonymousId} />
                    </td>
                    <td className={cnMuted}>{r.location}</td>
                    <td className={tdCls}>
                      <Badge className={REPORT_STATUS_META[r.status].classes}>{REPORT_STATUS_META[r.status].label}</Badge>
                    </td>
                    <td className={cnMuted}>{timeAgo(r.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableShell>
        )}
      </section>
    </div>
  );
}

const cnMuted = `${tdCls} text-muted`;
