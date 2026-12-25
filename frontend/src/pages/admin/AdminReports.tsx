import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Badge, Button, ConfirmDialog, Drawer, EmptyState, PageHeader, RecoveryBadge, SkeletonRows, TypeBadge } from "../../components/ui";
import { useAuth, useToast } from "../../context/AppContext";
import {
  adminModerateReport,
  apiErrorMessage,
  fetchAdminCases,
  fetchAdminReports,
  type AdminCaseRow,
  type AdminReportRow,
} from "../../services/data";
import { formatDate, formatDateTime, REPORT_STATUS_META, type ReportStatus, type ReportType } from "../../types";
import { IdentityCard, PageNote, PersonCell, SearchInput, TableShell, Tabs, tdCls, thCls } from "./adminShared";

type TypeTab = "ALL" | ReportType;

export default function AdminReports() {
  const { user } = useAuth();
  const { push } = useToast();
  const [rows, setRows] = useState<AdminReportRow[]>([]);
  const [cases, setCases] = useState<AdminCaseRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<TypeTab>("ALL");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"" | ReportStatus>("");
  const [selected, setSelected] = useState<AdminReportRow | null>(null);
  const [pending, setPending] = useState<{ report: AdminReportRow; next: ReportStatus } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [r, c] = await Promise.all([fetchAdminReports(), fetchAdminCases()]);
    setRows(r);
    setCases(c);
    setLoading(false);
  }, []);

  useEffect(() => {
    load().catch((e) => {
      push("error", "Could not load reports", apiErrorMessage(e));
      setLoading(false);
    });
  }, [load, push]);

  const q = search.trim().toLowerCase();
  const filtered = rows.filter((r) => {
    if (tab !== "ALL" && r.type !== tab) return false;
    if (statusFilter && r.status !== statusFilter) return false;
    if (!q) return true;
    return [
      r.title,
      r.trackingId,
      r.location,
      r.category,
      r.reporterAnonymousId,
      r.reporter?.name ?? "",
      r.reporter?.rollNumber ?? "",
      r.reporter?.email ?? "",
    ].some((v) => v.toLowerCase().includes(q));
  });

  const moderate = async () => {
    if (!pending || !user) return;
    setBusy(true);
    try {
      await adminModerateReport(pending.report.id, pending.next, user);
      push("success", "Report updated", `${pending.report.trackingId} is now ${REPORT_STATUS_META[pending.next].label.toLowerCase()}.`);
      setPending(null);
      setSelected(null);
      await load();
    } catch (e) {
      push("error", "Update failed", apiErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const selectedCases = selected ? cases.filter((c) => c.reportId === selected.id) : [];
  const closed = selected?.status === "CLOSED" || selected?.status === "ARCHIVED";

  return (
    <div className="animate-rise">
      <PageHeader title="All reports" subtitle="Every lost and found report with the reporter's full identity. Visible to administrators only." />

      <div className="mb-5 space-y-4 rounded-xl border border-line bg-surface p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <Tabs<TypeTab>
            value={tab}
            onChange={setTab}
            items={[
              { value: "ALL", label: "All", count: rows.length },
              { value: "LOST", label: "Lost", count: rows.filter((r) => r.type === "LOST").length },
              { value: "FOUND", label: "Found", count: rows.filter((r) => r.type === "FOUND").length },
            ]}
          />
          <div className="flex flex-col gap-2 sm:flex-row">
            <SearchInput value={search} onChange={setSearch} placeholder="Search item, tracking ID, name, roll no…" />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as "" | ReportStatus)}
              aria-label="Filter by status"
              className="rounded-md border border-line bg-surface px-3 py-2.5 text-sm text-ink focus:border-brand focus:outline-none"
            >
              <option value="">All statuses</option>
              {(Object.keys(REPORT_STATUS_META) as ReportStatus[]).map((s) => (
                <option key={s} value={s}>{REPORT_STATUS_META[s].label}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {loading ? (
        <SkeletonRows count={6} />
      ) : filtered.length === 0 ? (
        <EmptyState icon="bi-inbox" title="No reports match" message="Adjust the filters or search terms to see more reports." />
      ) : (
        <TableShell>
          <table className="w-full min-w-[820px]">
            <thead className="border-b border-line">
              <tr>
                <th className={thCls}>Item</th>
                <th className={thCls}>Type</th>
                <th className={thCls}>Reporter identity</th>
                <th className={thCls}>Location</th>
                <th className={thCls}>Status</th>
                <th className={thCls}>Date</th>
                <th className={`${thCls} text-right`}>Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filtered.map((r) => (
                <tr key={r.id} className="hover:bg-cloud/60">
                  <td className={tdCls}>
                    <div className="flex items-center gap-3">
                      {r.imageUrl ? (
                        <img src={r.imageUrl} alt="" className="h-11 w-11 shrink-0 rounded-md border border-line object-cover" />
                      ) : (
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-line bg-cloud text-muted">
                          <i className="bi bi-box-seam" />
                        </span>
                      )}
                      <div className="min-w-0">
                        <p className="max-w-[175px] truncate font-semibold text-ink">{r.title}</p>
                        <p className="font-mono text-xs text-muted">{r.trackingId}</p>
                      </div>
                    </div>
                  </td>
                  <td className={tdCls}><TypeBadge type={r.type} /></td>
                  <td className={tdCls}>
                    <PersonCell person={r.reporter} fallback={r.origin === "OFFICE" ? "Lost & Found Office" : r.reporterAnonymousId} />
                  </td>
                  <td className={`${tdCls} text-muted`}>{r.location}</td>
                  <td className={tdCls}>
                    <Badge className={REPORT_STATUS_META[r.status].classes}>{REPORT_STATUS_META[r.status].label}</Badge>
                  </td>
                  <td className={`${tdCls} whitespace-nowrap text-muted`}>{formatDate(r.date)}</td>
                  <td className={`${tdCls} text-right`}>
                    <Button variant="outline" size="sm" onClick={() => setSelected(r)}>
                      <i className="bi bi-eye" /> Review
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableShell>
      )}

      {/* ------------------------- report review drawer ------------------------- */}
      <Drawer
        open={!!selected}
        onClose={() => setSelected(null)}
        title={selected ? selected.title : "Report review"}
        subtitle={selected?.trackingId}
        footer={
          selected ? (
            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
              <Link
                to={`/reports/${selected.id}`}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-md border border-line px-4 text-sm font-semibold text-ink transition-colors hover:border-brand hover:text-brand-dark"
              >
                <i className="bi bi-box-arrow-up-right" /> Public view
              </Link>
              <div className="flex flex-col gap-2 sm:flex-row">
                {closed ? (
                  <Button size="sm" className="h-10" onClick={() => setPending({ report: selected, next: "OPEN" })}>
                    <i className="bi bi-arrow-counterclockwise" /> Reopen report
                  </Button>
                ) : (
                  <>
                    <Button variant="outline" size="sm" className="h-10" onClick={() => setPending({ report: selected, next: "CLOSED" })}>
                      <i className="bi bi-x-circle" /> Close report
                    </Button>
                    <Button variant="accent" size="sm" className="h-10" onClick={() => setPending({ report: selected, next: "ARCHIVED" })}>
                      <i className="bi bi-archive" /> Archive report
                    </Button>
                  </>
                )}
              </div>
            </div>
          ) : undefined
        }
      >
        {selected && (
          <div className="space-y-5">
            {selected.imageUrl ? (
              <div className="overflow-hidden rounded-lg border border-line bg-cloud">
                <img
                  src={selected.imageUrl}
                  alt={selected.title}
                  className="mx-auto max-h-64 w-full object-contain sm:max-h-72"
                />
              </div>
            ) : (
              <div className="flex h-40 w-full items-center justify-center rounded-lg border border-line bg-cloud text-4xl text-muted">
                <i className="bi bi-image" />
              </div>
            )}

            <div>
              <div className="flex flex-wrap items-center gap-2">
                <TypeBadge type={selected.type} />
                <Badge className={REPORT_STATUS_META[selected.status].classes}>{REPORT_STATUS_META[selected.status].label}</Badge>
                {selected.origin === "OFFICE" && <Badge className="border-line bg-cloud text-muted">Registered by office</Badge>}
              </div>
              <h3 className="mt-3 text-lg font-bold text-ink">{selected.title}</h3>
              <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-muted">{selected.description}</p>
              {selected.additionalInfo && (
                <p className="mt-2 rounded-lg bg-cloud px-3 py-2 text-sm text-muted">
                  <strong className="text-ink">Additional:</strong> {selected.additionalInfo}
                </p>
              )}
            </div>

            <dl className="grid gap-3 rounded-lg border border-line p-4 text-sm sm:grid-cols-2">
              <Detail k="Tracking ID" v={selected.trackingId} mono />
              <Detail k="Category" v={selected.category} />
              <Detail k="Location" v={selected.location} />
              <Detail k={selected.type === "LOST" ? "Date lost" : "Date found"} v={`${formatDate(selected.date)}${selected.time ? ` · ${selected.time}` : ""}`} />
              <Detail k="Published" v={formatDateTime(selected.createdAt)} />
              <Detail k="Responses" v={String(selected.responsesCount)} />
            </dl>

            <IdentityCard
              label="Reporter (admin view)"
              person={selected.reporter}
              fallback={selected.origin === "OFFICE" ? "Lost & Found Office" : selected.reporterAnonymousId}
            />

            {selectedCases.length > 0 && (
              <div>
                <p className="mb-2 text-xs font-bold uppercase tracking-wider text-muted">Linked recovery cases</p>
                <ul className="space-y-2">
                  {selectedCases.map((c) => (
                    <li key={c.id}>
                      <Link
                        to={`/admin/cases/${c.id}`}
                        onClick={() => setSelected(null)}
                        className="flex items-center justify-between gap-3 rounded-lg border border-line p-3 transition-colors hover:border-brand/40"
                      >
                        <span className="font-mono text-xs font-semibold text-ink">{c.trackingId}</span>
                        <RecoveryBadge status={c.status} />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <PageNote>Closing or archiving hides the report from the public feed. The action is recorded in the audit log.</PageNote>
          </div>
        )}
      </Drawer>

      <ConfirmDialog
        open={!!pending}
        title={pending?.next === "OPEN" ? "Reopen this report?" : pending?.next === "CLOSED" ? "Close this report?" : "Archive this report?"}
        message={`Report ${pending?.report.trackingId} (“${pending?.report.title}”) will be set to ${REPORT_STATUS_META[pending?.next ?? "OPEN"].label.toLowerCase()}.`}
        confirmLabel={pending?.next === "OPEN" ? "Reopen" : pending?.next === "CLOSED" ? "Close report" : "Archive report"}
        danger={pending?.next !== "OPEN"}
        loading={busy}
        onConfirm={moderate}
        onCancel={() => setPending(null)}
      />
    </div>
  );
}

function Detail({ k, v, mono }: { k: string; v: string; mono?: boolean }) {
  return (
    <div>
      <dt className="text-[11px] font-bold uppercase tracking-wider text-muted">{k}</dt>
      <dd className={`mt-0.5 font-medium text-ink ${mono ? "font-mono text-xs" : ""}`}>{v}</dd>
    </div>
  );
}
