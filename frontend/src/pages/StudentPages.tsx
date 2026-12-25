import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ReportCard, ReportFilters, EMPTY_FILTERS, type FilterState } from "../components/ReportCard";
import {
  Avatar,
  Badge,
  Button,
  EmptyState,
  PageHeader,
  RecoveryBadge,
  RecoveryTimeline,
  SkeletonCard,
  SkeletonRows,
  StatCard,
  TypeBadge,
} from "../components/ui";
import { useAuth, useToast } from "../context/AppContext";
import {
  fetchCases,
  fetchCase,
  fetchMyCctvRequests,
  fetchMyReports,
  fetchReport,
  fetchMyResponses,
  fetchNotifications,
  fetchReports,
  fetchResponsesToMyReports,
  markAllNotificationsRead,
  markNotificationRead,
} from "../services/data";
import { formatDate, formatDateTime, timeAgo, type AppNotification, type CctvRequest, type FinderResponse, type RecoveryCase, type Report } from "../types";

/* ------------------------------ Overview ------------------------------ */

export function StudentOverview() {
  const { user } = useAuth();
  const [myReports, setMyReports] = useState<Report[]>([]);
  const [cases, setCases] = useState<RecoveryCase[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    let live = true;
    Promise.all([fetchMyReports(user.id), fetchCases(user.id), fetchNotifications(user.id)])
      .then(([r, c, n]) => {
        if (!live) return;
        setMyReports(r);
        setCases(c);
        setNotifications(n);
        setLoading(false);
      })
      .catch(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [user]);

  if (!user) return null;
  const activeLost = myReports.filter((r) => r.type === "LOST" && (r.status === "OPEN" || r.status === "IN_RECOVERY")).length;
  const foundCount = myReports.filter((r) => r.type === "FOUND").length;
  const activeCases = cases.filter((c) => !["COLLECTED", "CANCELLED", "REJECTED"].includes(c.status)).length;
  const recent = myReports.slice(0, 3);

  return (
    <div className="animate-rise">
      <PageHeader
        title={`Welcome back, ${user.name.split(" ")[0]}`}
        subtitle="Here's what's happening with your reports and recovery cases."
        action={
          <div className="flex flex-wrap gap-2">
            <Link to="/app/report/new?type=lost" className="inline-flex h-11 items-center gap-2 rounded-md bg-accent px-4 text-sm font-semibold text-white hover:bg-accent-dark">
              <i className="bi bi-search" /> Report Lost Item
            </Link>
            <Link to="/app/report/new?type=found" className="inline-flex h-11 items-center gap-2 rounded-md bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark">
              <i className="bi bi-box-seam" /> Report Found Item
            </Link>
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard icon="bi-flag" label="Reports submitted" value={loading ? "—" : myReports.length} to="/app/my-lost" />
        <StatCard icon="bi-search" label="Active lost reports" value={loading ? "—" : activeLost} tone="red" to="/app/my-lost" />
        <StatCard icon="bi-box-seam" label="Found reports" value={loading ? "—" : foundCount} tone="green" to="/app/my-found" />
        <StatCard icon="bi-diagram-3" label="Recovery cases" value={loading ? "—" : activeCases} tone="amber" to="/app/recovery" />
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        {/* Recent activity */}
        <section className="rounded-xl border border-line bg-surface p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-ink">Recent activity</h2>
            <Link to="/app/notifications" className="text-sm font-semibold text-brand-dark hover:underline">All notifications</Link>
          </div>
          {loading ? (
            <div className="mt-4"><SkeletonRows count={3} /></div>
          ) : notifications.length === 0 ? (
            <p className="mt-4 text-sm text-muted">No activity yet. When something happens with your reports, it will show up here.</p>
          ) : (
            <ul className="mt-4 divide-y divide-line">
              {notifications.slice(0, 4).map((n) => (
                <li key={n.id} className="flex gap-3 py-3">
                  <span className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${n.read ? "bg-cloud text-muted" : "bg-brand-soft text-brand-dark"}`}>
                    <i className="bi bi-bell text-sm" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink">{n.title}</p>
                    <p className="truncate text-xs text-muted">{n.message}</p>
                    <p className="mt-0.5 text-xs text-muted">{timeAgo(n.createdAt)}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* My recent reports */}
        <section className="rounded-xl border border-line bg-surface p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-ink">Your recent reports</h2>
            <Link to="/app/my-lost" className="text-sm font-semibold text-brand-dark hover:underline">View all</Link>
          </div>
          {loading ? (
            <div className="mt-4"><SkeletonRows count={3} /></div>
          ) : recent.length === 0 ? (
            <div className="mt-4 rounded-lg bg-cloud p-4 text-sm text-muted">
              <i className="bi bi-inbox mr-1.5 text-brand" />
              You haven&apos;t submitted any reports yet.{" "}
              <Link to="/app/report/new?type=lost" className="font-semibold text-brand-dark hover:underline">Report your first item</Link>.
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-line">
              {recent.map((r) => (
                <li key={r.id}>
                  <Link to={`/reports/${r.id}`} className="flex items-center gap-3 py-3 hover:opacity-80">
                    {r.imageUrl ? (
                      <img src={r.imageUrl} alt="" className="h-12 w-12 shrink-0 rounded-lg border border-line object-cover" />
                    ) : (
                      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-line bg-cloud text-muted"><i className="bi bi-box-seam" /></span>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-ink">{r.title}</p>
                      <p className="text-xs text-muted">{r.trackingId} · {timeAgo(r.createdAt)}</p>
                    </div>
                    <TypeBadge type={r.type} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Active recovery cases */}
      {activeCases > 0 && (
        <section className="mt-8 rounded-xl border border-line bg-surface p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-ink">Active recovery cases</h2>
            <Link to="/app/recovery" className="text-sm font-semibold text-brand-dark hover:underline">Track all cases</Link>
          </div>
          <ul className="mt-4 space-y-3">
            {cases.filter((c) => !["COLLECTED", "CANCELLED", "REJECTED"].includes(c.status)).slice(0, 3).map((c) => (
              <li key={c.id}>
                <Link to={`/app/recovery/${c.id}`} className="flex flex-wrap items-center gap-3 rounded-lg border border-line p-4 hover:border-brand/40">
                  <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-soft text-brand-dark"><i className="bi bi-diagram-3" /></span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-ink">{c.trackingId}</p>
                    <p className="text-xs text-muted">Updated {timeAgo(c.updatedAt)}</p>
                  </div>
                  <RecoveryBadge status={c.status} />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

/* ------------------------------- Browse ------------------------------- */

export function BrowsePage() {
  const [filters, setFilters] = useState<FilterState>(EMPTY_FILTERS);
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let live = true;
    setLoading(true);
    fetchReports(filters)
      .then((r) => live && (setReports(r), setLoading(false)))
      .catch(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [filters]);

  return (
    <div className="animate-rise">
      <PageHeader title="Campus report feed" subtitle="Browse all published lost and found reports from students." />
      <ReportFilters filters={filters} onChange={setFilters} />
      <div className="mt-6">
        {loading ? (
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => <SkeletonCard key={i} />)}
          </div>
        ) : reports.length === 0 ? (
          <EmptyState
            icon="bi-search"
            title="No reports match your filters"
            message="Try a different search term or clear the filters to see the full campus feed."
            action={<Button variant="outline" onClick={() => setFilters(EMPTY_FILTERS)}>Clear filters</Button>}
          />
        ) : (
          <>
            <p className="mb-4 text-sm text-muted">{reports.length} report{reports.length === 1 ? "" : "s"} found</p>
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {reports.map((r) => <ReportCard key={r.id} report={r} />)}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/* ----------------------------- My reports ----------------------------- */

export function MyReportsPage({ type }: { type: "LOST" | "FOUND" }) {
  const { user } = useAuth();
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    let live = true;
    fetchMyReports(user.id, type)
      .then((r) => live && (setReports(r), setLoading(false)))
      .catch(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [user, type]);

  return (
    <div className="animate-rise">
      <PageHeader
        title={type === "LOST" ? "My lost reports" : "My found reports"}
        subtitle={type === "LOST" ? "Items you reported as lost." : "Items you found and published for their owners."}
        action={
          <Link to={`/app/report/new?type=${type.toLowerCase()}`} className="inline-flex h-11 items-center gap-2 rounded-md bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark">
            <i className="bi bi-plus-lg" /> New report
          </Link>
        }
      />
      {loading ? (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => <SkeletonCard key={i} />)}
        </div>
      ) : reports.length === 0 ? (
        <EmptyState
          icon={type === "LOST" ? "bi-search" : "bi-box-seam"}
          title={`No ${type.toLowerCase()} reports yet`}
          message={type === "LOST" ? "When you lose something, report it here so the campus can help you find it." : "Found an item on campus? Publish it so its owner can claim it."}
          action={<Link to={`/app/report/new?type=${type.toLowerCase()}`} className="inline-flex h-11 items-center gap-2 rounded-md bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark"><i className="bi bi-plus-lg" /> Create a report</Link>}
        />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {reports.map((r) => <ReportCard key={r.id} report={r} />)}
        </div>
      )}
    </div>
  );
}

/* ----------------------------- My responses ---------------------------- */

export function MyResponsesPage() {
  const { user } = useAuth();
  const [mine, setMine] = useState<FinderResponse[]>([]);
  const [toMine, setToMine] = useState<FinderResponse[]>([]);
  const [reportMap, setReportMap] = useState<Record<string, Report>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    let live = true;
    Promise.all([fetchMyResponses(user.id), fetchResponsesToMyReports(user.id), fetchReports({})])
      .then(([m, t, all]) => {
        if (!live) return;
        setMine(m);
        setToMine(t);
        setReportMap(Object.fromEntries(all.map((r) => [r.id, r])));
        setLoading(false);
      })
      .catch(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [user]);

  const ResponseRow = ({ r, mine: isMine }: { r: FinderResponse; mine: boolean }) => {
    const report = reportMap[r.reportId];
    return (
      <li className="rounded-xl border border-line bg-surface p-4">
        <div className="flex flex-wrap items-center gap-2">
          <Avatar name={isMine ? r.finderAnonymousId : report?.reporterAnonymousId ?? "?"} size="sm" />
          <span className="text-sm font-bold text-ink">{isMine ? r.finderAnonymousId : report?.reporterAnonymousId}</span>
          <Badge className="border-indigo-200 bg-indigo-50 text-indigo-700">{r.status.replace("_", " ")}</Badge>
          <span className="ml-auto text-xs text-muted">{formatDateTime(r.createdAt)}</span>
        </div>
        {report && (
          <Link to={`/reports/${report.id}`} className="mt-2 block text-sm font-semibold text-brand-dark hover:underline">
            {report.title} <span className="font-normal text-muted">({report.trackingId})</span>
          </Link>
        )}
        <p className="mt-1.5 line-clamp-2 text-sm text-muted">{r.description}</p>
        <p className="mt-1.5 text-xs text-muted">Reference: {r.referenceId}</p>
      </li>
    );
  };

  return (
    <div className="animate-rise">
      <PageHeader title="My responses" subtitle="Finder responses you submitted and responses received on your reports." />
      {loading ? (
        <SkeletonRows count={4} />
      ) : (
        <div className="grid gap-8 lg:grid-cols-2">
          <section>
            <h2 className="mb-3 flex items-center gap-2 text-base font-bold text-ink">
              <i className="bi bi-send text-brand" /> Responses I submitted ({mine.length})
            </h2>
            {mine.length === 0 ? (
              <EmptyState icon="bi-send" title="No responses submitted" message="When you find an item, respond to its lost report from the report page." />
            ) : (
              <ul className="space-y-3">{mine.map((r) => <ResponseRow key={r.id} r={r} mine />)}</ul>
            )}
          </section>
          <section>
            <h2 className="mb-3 flex items-center gap-2 text-base font-bold text-ink">
              <i className="bi bi-reply-all text-brand" /> Responses to my reports ({toMine.length})
            </h2>
            {toMine.length === 0 ? (
              <EmptyState icon="bi-reply-all" title="No responses received" message="When a student finds one of your lost items, their response will appear here." />
            ) : (
              <ul className="space-y-3">{toMine.map((r) => <ResponseRow key={r.id} r={r} mine={false} />)}</ul>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

/* --------------------------- Recovery tracking ------------------------- */

export function RecoveryListPage() {
  const { user } = useAuth();
  const [cases, setCases] = useState<RecoveryCase[]>([]);
  const [reportMap, setReportMap] = useState<Record<string, Report>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    let live = true;
    Promise.all([fetchCases(user.id), fetchReports({})])
      .then(([c, all]) => {
        if (!live) return;
        setCases(c);
        setReportMap(Object.fromEntries(all.map((r) => [r.id, r])));
        setLoading(false);
      })
      .catch(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [user]);

  return (
    <div className="animate-rise">
      <PageHeader title="Recovery tracking" subtitle="Follow each case from finder response to collection at the office." />
      {loading ? (
        <SkeletonRows count={3} />
      ) : cases.length === 0 ? (
        <EmptyState
          icon="bi-diagram-3"
          title="No recovery cases yet"
          message="When you respond to a lost report or claim a found item, a tracked recovery case will appear here."
          action={<Link to="/app/browse" className="inline-flex h-11 items-center gap-2 rounded-md bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark"><i className="bi bi-search" /> Browse reports</Link>}
        />
      ) : (
        <ul className="space-y-4">
          {cases.map((c) => {
            const report = reportMap[c.reportId];
            const isOwner = user && c.ownerId === user.id;
            return (
              <li key={c.id}>
                <Link to={`/app/recovery/${c.id}`} className="flex flex-wrap items-center gap-4 rounded-xl border border-line bg-surface p-4 hover:border-brand/40 sm:p-5">
                  {report?.imageUrl ? (
                    <img src={report.imageUrl} alt="" className="h-16 w-16 shrink-0 rounded-lg border border-line object-cover" />
                  ) : (
                    <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg border border-line bg-cloud text-xl text-muted"><i className="bi bi-box-seam" /></span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-base font-bold text-ink">{report?.title ?? "Item"}</p>
                    <p className="mt-0.5 text-xs text-muted">
                      Case {c.trackingId} · You are the {isOwner ? "owner" : "finder"} · Updated {timeAgo(c.updatedAt)}
                    </p>
                  </div>
                  <RecoveryBadge status={c.status} />
                  <i className="bi bi-chevron-right text-muted" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function RecoveryDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const [recoveryCase, setRecoveryCase] = useState<RecoveryCase | null>(null);
  const [report, setReport] = useState<Report | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    let live = true;
    (async () => {
      const c = await fetchCase(id);
      if (!live) return;
      setRecoveryCase(c);
      if (c) setReport(await fetchReport(c.reportId));
      setLoading(false);
    })().catch(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [id]);

  if (loading) return <SkeletonRows count={5} />;
  if (!recoveryCase) {
    return <EmptyState icon="bi-question-circle" title="Case not found" message="This recovery case does not exist or you don't have access to it." />;
  }

  const isOwner = user && recoveryCase.ownerId === user.id;
  const awaitingDeposit = recoveryCase.status === "AWAITING_DEPOSIT";
  const ready = recoveryCase.status === "READY_FOR_COLLECTION";

  return (
    <div className="animate-rise">
      <Link to="/app/recovery" className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink">
        <i className="bi bi-arrow-left" /> All recovery cases
      </Link>
      <div className="mt-4 grid gap-6 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <div className="rounded-xl border border-line bg-surface p-5 sm:p-6">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-extrabold tracking-tight text-ink">{recoveryCase.trackingId}</h1>
              <RecoveryBadge status={recoveryCase.status} />
            </div>
            <p className="mt-1 text-sm text-muted">
              You are the <strong className="text-ink">{isOwner ? "owner" : "finder"}</strong> in this case · Created {formatDate(recoveryCase.createdAt)} · Last updated {formatDateTime(recoveryCase.updatedAt)}
            </p>

            {awaitingDeposit && !isOwner && (
              <div className="mt-5 rounded-lg border border-amber-200 bg-amber-50 p-4">
                <p className="flex items-center gap-2 text-sm font-bold text-amber-800"><i className="bi bi-geo-alt-fill" /> Deposit instructions</p>
                <p className="mt-1.5 text-sm leading-relaxed text-amber-800">
                  Please bring the item to the <strong>Lost &amp; Found office, Admin Block, Room 104</strong> between
                  9 AM and 4 PM (Mon–Fri). Bring your university ID — the office will verify your identity and
                  physically receive the item. Your case ID is <strong>{recoveryCase.trackingId}</strong>.
                </p>
              </div>
            )}
            {ready && isOwner && (
              <div className="mt-5 rounded-lg border border-emerald-200 bg-emerald-50 p-4">
                <p className="flex items-center gap-2 text-sm font-bold text-emerald-800"><i className="bi bi-bag-check-fill" /> Ready for collection</p>
                <p className="mt-1.5 text-sm leading-relaxed text-emerald-800">
                  Your item has been received and verified at the office. Visit the <strong>Lost &amp; Found office,
                  Admin Block, Room 104</strong> with your university ID to collect it. The office will verify your
                  identity and ownership evidence before releasing the item.
                </p>
              </div>
            )}
            {recoveryCase.status === "COLLECTED" && (
              <div className="mt-5 rounded-lg border border-line bg-cloud p-4 text-sm text-muted">
                <i className="bi bi-check-circle-fill mr-1.5 text-emerald-600" />
                This case is complete. The item was collected and the full history is preserved below.
              </div>
            )}
            {recoveryCase.status === "REJECTED" && recoveryCase.adminNotes && (
              <div className="mt-5 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                <strong>Office note:</strong> {recoveryCase.adminNotes}
              </div>
            )}

            <h2 className="mb-4 mt-7 text-base font-bold text-ink">Case timeline</h2>
            <RecoveryTimeline recoveryCase={recoveryCase} />

            <h2 className="mb-3 mt-8 text-base font-bold text-ink">Case history</h2>
            <ul className="space-y-3">
              {[...recoveryCase.history].reverse().map((e) => (
                <li key={e.id} className="rounded-lg border border-line p-3.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-ink">{e.label}</span>
                    <Badge className="border-slate-200 bg-cloud text-slate-600">{e.actor}</Badge>
                    <span className="ml-auto text-xs text-muted">{formatDateTime(e.createdAt)}</span>
                  </div>
                  <p className="mt-1 text-sm text-muted">{e.description}</p>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <aside className="space-y-5 lg:col-span-2">
          {report && (
            <div className="rounded-xl border border-line bg-surface p-5">
              <h2 className="text-base font-bold text-ink">Related item</h2>
              <Link to={`/reports/${report.id}`} className="mt-3 block">
                {report.imageUrl && <img src={report.imageUrl} alt={report.title} className="aspect-[4/3] w-full rounded-lg border border-line object-cover" />}
                <p className="mt-3 text-sm font-bold text-ink hover:text-brand-dark">{report.title}</p>
                <p className="mt-1 text-xs text-muted">{report.trackingId} · {report.location}</p>
              </Link>
              <div className="mt-3"><TypeBadge type={report.type} /></div>
            </div>
          )}
          <div className="rounded-xl border border-line bg-surface p-5">
            <h2 className="text-base font-bold text-ink">Need help?</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              Visit the Lost &amp; Found office (Admin Block, Room 104) or email{" "}
              <a className="font-semibold text-brand-dark hover:underline" href="mailto:lostfound@university.edu">lostfound@university.edu</a>.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}

/* ----------------------------- Notifications --------------------------- */

const NOTIF_ICONS: Record<string, string> = {
  FINDER_RESPONSE: "bi-reply-all",
  READY_FOR_COLLECTION: "bi-bag-check",
  CASE_COMPLETED: "bi-check-circle",
  DEPOSIT_INSTRUCTIONS: "bi-geo-alt",
  ITEM_RECEIVED: "bi-box-arrow-in-down",
  CLAIM_SUBMITTED: "bi-patch-check",
  CLAIM_UPDATE: "bi-patch-check",
  CASE_REJECTED: "bi-x-circle",
  CCTV_UPDATE: "bi-camera-video",
  PENDING_RESPONSE: "bi-hourglass-split",
  CCTV_REQUEST: "bi-camera-video",
};

export function NotificationsPage() {
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [list, setList] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    if (!user) return;
    setList(await fetchNotifications(user.id));
    setLoading(false);
  };

  useEffect(() => {
    load().catch(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const open = async (n: AppNotification) => {
    await markNotificationRead(n.id);
    setList((prev) => prev.map((x) => (x.id === n.id ? { ...x, read: true } : x)));
    if (n.link) navigate(n.link);
  };

  const markAll = async () => {
    if (!user) return;
    await markAllNotificationsRead(user.id);
    setList((prev) => prev.map((x) => ({ ...x, read: true })));
    toast.push("success", "All caught up", "All notifications marked as read.");
  };

  const unread = list.filter((n) => !n.read).length;

  return (
    <div className="animate-rise">
      <PageHeader
        title="Notifications"
        subtitle={unread ? `${unread} unread notification${unread === 1 ? "" : "s"}` : "You're all caught up."}
        action={unread > 0 ? <Button variant="outline" onClick={markAll}><i className="bi bi-check2-all" /> Mark all as read</Button> : undefined}
      />
      {loading ? (
        <SkeletonRows count={5} />
      ) : list.length === 0 ? (
        <EmptyState icon="bi-bell" title="No notifications" message="Finder responses, case updates and office messages will appear here." />
      ) : (
        <ul className="space-y-3">
          {list.map((n) => (
            <li key={n.id}>
              <button
                onClick={() => open(n)}
                className={`flex w-full items-start gap-3.5 rounded-xl border p-4 text-left transition-colors ${n.read ? "border-line bg-surface" : "border-brand/30 bg-brand-soft/40"}`}
              >
                <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${n.read ? "bg-cloud text-muted" : "bg-surface text-brand-dark"}`}>
                  <i className={`bi ${NOTIF_ICONS[n.type] ?? "bi-bell"}`} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-ink">{n.title}</span>
                    {!n.read && <span className="h-2 w-2 rounded-full bg-brand" aria-label="Unread" />}
                  </span>
                  <span className="mt-0.5 block text-sm text-muted">{n.message}</span>
                  <span className="mt-1 block text-xs text-muted">{timeAgo(n.createdAt)}</span>
                </span>
                <i className="bi bi-chevron-right mt-1 text-muted" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* -------------------------------- Profile ------------------------------ */

export function ProfilePage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [cctv, setCctv] = useState<CctvRequest[]>([]);

  useEffect(() => {
    if (!user) return;
    fetchMyCctvRequests(user.id).then(setCctv).catch(() => {});
  }, [user]);

  if (!user) return null;

  const onLogout = async () => {
    await logout();
    toast.push("info", "Logged out", "You have been signed out securely.");
    navigate("/");
  };

  const rows: [string, string][] = [
    ["Full name", user.name],
    ["Anonymous ID", user.anonymousId],
    ["University email", user.email],
    ["Roll number", user.rollNumber],
    ["Department", user.department],
    ["Account status", user.status],
    ["Member since", formatDate(user.createdAt)],
  ];

  return (
    <div className="animate-rise">
      <PageHeader title="Profile & account" subtitle="Your account information. Your identity is only visible to the Lost & Found office." />
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-line bg-surface p-5 sm:p-6">
          <div className="flex items-center gap-4">
            <Avatar name={user.name} size="lg" />
            <div>
              <h2 className="text-lg font-extrabold text-ink">{user.name}</h2>
              <p className="text-sm text-muted">{user.anonymousId} · {user.department}</p>
            </div>
          </div>
          <dl className="mt-6 divide-y divide-line">
            {rows.map(([k, v]) => (
              <div key={k} className="flex items-center justify-between gap-4 py-3">
                <dt className="text-sm text-muted">{k}</dt>
                <dd className="text-sm font-semibold text-ink">{v}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-6 flex flex-col gap-2 sm:flex-row">
            <Button variant="outline" onClick={() => toast.push("info", "Change password", "A password reset link will be sent to your university email.")}>
              <i className="bi bi-key" /> Change password
            </Button>
            <Button variant="outline" onClick={onLogout}>
              <i className="bi bi-box-arrow-right" /> Log out
            </Button>
          </div>
        </section>

        <section className="rounded-xl border border-line bg-surface p-5 sm:p-6">
          <h2 className="flex items-center gap-2 text-base font-bold text-ink">
            <i className="bi bi-camera-video text-brand" /> My CCTV requests ({cctv.length})
          </h2>
          {cctv.length === 0 ? (
            <p className="mt-3 text-sm text-muted">
              No CCTV requests yet. You can request a footage review from any report page.
            </p>
          ) : (
            <ul className="mt-4 space-y-3">
              {cctv.map((c) => (
                <li key={c.id} className="rounded-lg border border-line p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-ink">{c.referenceId}</span>
                    <Badge className={c.status === "APPROVED" ? "border-emerald-200 bg-emerald-50 text-emerald-700" : c.status === "REJECTED" ? "border-red-200 bg-red-50 text-red-600" : "border-amber-200 bg-amber-50 text-amber-700"}>
                      {c.status.replace("_", " ")}
                    </Badge>
                    <span className="ml-auto text-xs text-muted">{formatDate(c.createdAt)}</span>
                  </div>
                  <p className="mt-1.5 text-sm text-muted">{c.location} · {formatDate(c.date)} · {c.timeRange}</p>
                  {c.adminNote && <p className="mt-1 text-xs text-muted">Office note: {c.adminNote}</p>}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
