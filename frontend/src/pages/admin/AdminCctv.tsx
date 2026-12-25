import { useEffect, useMemo, useState } from "react";
import { Badge, Button, ConfirmDialog, Drawer, EmptyState, PageHeader, SkeletonRows } from "../../components/ui";
import { useAuth, useToast } from "../../context/AppContext";
import { adminDecideCctv, apiErrorMessage, fetchAdminCctv, type AdminCctvRow } from "../../services/data";
import { formatDate, timeAgo, type CctvStatus } from "../../types";
import { IdentityCard, PageNote, SearchInput, TableShell, Tabs, tdCls, thCls } from "./adminShared";

type Tab = "ALL" | CctvStatus;

const STATUS_STYLE: Record<CctvStatus, string> = {
  PENDING: "border-amber-200 bg-amber-50 text-amber-700",
  APPROVED: "border-emerald-200 bg-emerald-50 text-emerald-700",
  REJECTED: "border-red-200 bg-red-50 text-red-600",
  MORE_INFO: "border-indigo-200 bg-indigo-50 text-indigo-700",
};

const STATUS_LABEL: Record<CctvStatus, string> = {
  PENDING: "Pending",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  MORE_INFO: "More info requested",
};

export default function AdminCctv() {
  const { user } = useAuth();
  const { push } = useToast();
  const [rows, setRows] = useState<AdminCctvRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>("PENDING");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<AdminCctvRow | null>(null);
  const [note, setNote] = useState("");
  const [decision, setDecision] = useState<{ status: CctvStatus; label: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    setRows(await fetchAdminCctv());
    setLoading(false);
  };

  useEffect(() => {
    load().catch((e) => {
      push("error", "Could not load CCTV requests", apiErrorMessage(e));
      setLoading(false);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [push]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (tab !== "ALL" && r.status !== tab) return false;
      if (!q) return true;
      return [r.referenceId, r.location, r.student?.name ?? "", r.student?.rollNumber ?? "", r.student?.email ?? ""]
        .some((v) => v.toLowerCase().includes(q));
    });
  }, [rows, tab, search]);

  const openReview = (r: AdminCctvRow) => {
    setSelected(r);
    setNote(r.adminNote ?? "");
  };

  /** Records the decision. Rejections and "more info" requests must include a note. */
  const decide = async () => {
    if (!selected || !user || !decision) return;
    if ((decision.status === "REJECTED" || decision.status === "MORE_INFO") && !note.trim()) {
      push("error", "Add a note", "Explain the decision so the student knows what to do next.");
      return;
    }
    setBusy(true);
    try {
      await adminDecideCctv(selected.id, decision.status, note.trim(), user);
      push("success", `CCTV request ${STATUS_LABEL[decision.status].toLowerCase()}`, selected.referenceId);
      setDecision(null);
      setSelected(null);
      setNote("");
      await load();
    } catch (e) {
      push("error", "Decision could not be saved", apiErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="animate-rise">
      <PageHeader title="CCTV requests" subtitle="Review student requests for footage review. Students never receive footage." />

      <div className="mb-5 space-y-4 rounded-xl border border-line bg-surface p-4">
        <Tabs<Tab>
          value={tab}
          onChange={setTab}
          items={[
            { value: "PENDING", label: "Pending", count: rows.filter((r) => r.status === "PENDING").length },
            { value: "MORE_INFO", label: "More info", count: rows.filter((r) => r.status === "MORE_INFO").length },
            { value: "APPROVED", label: "Approved", count: rows.filter((r) => r.status === "APPROVED").length },
            { value: "REJECTED", label: "Rejected", count: rows.filter((r) => r.status === "REJECTED").length },
            { value: "ALL", label: "All", count: rows.length },
          ]}
        />
        <SearchInput value={search} onChange={setSearch} placeholder="Search reference, student, roll no, location…" />
      </div>

      {loading ? (
        <SkeletonRows count={4} />
      ) : visible.length === 0 ? (
        <EmptyState icon="bi-camera-video" title="No requests here" message="CCTV review requests from students appear in this queue." />
      ) : (
        <TableShell>
          <table className="w-full min-w-[820px]">
            <thead className="border-b border-line">
              <tr>
                <th className={thCls}>Reference</th>
                <th className={thCls}>Student identity</th>
                <th className={thCls}>Location &amp; time</th>
                <th className={thCls}>Reason</th>
                <th className={thCls}>Status</th>
                <th className={`${thCls} text-right`}>Review</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {visible.map((r) => (
                <tr key={r.id} className="hover:bg-cloud/60">
                  <td className={`${tdCls} font-mono text-xs font-semibold text-ink`}>
                    {r.referenceId}
                    <span className="mt-0.5 block font-sans font-normal text-muted">{timeAgo(r.createdAt)}</span>
                  </td>
                  <td className={tdCls}>
                    {r.student ? (
                      <span className="block">
                        <span className="block font-semibold text-ink">{r.student.name}</span>
                        <span className="block text-xs text-muted">{r.student.rollNumber} · {r.student.email}</span>
                      </span>
                    ) : (
                      <span className="text-muted">{r.studentName ?? r.studentId}</span>
                    )}
                  </td>
                  <td className={tdCls}>
                    <span className="block text-ink">{r.location}</span>
                    <span className="block text-xs text-muted">{formatDate(r.date)} · {r.timeRange}</span>
                  </td>
                  <td className={`${tdCls} max-w-[260px]`}>
                    <p className="line-clamp-2 text-muted">{r.reason}</p>
                  </td>
                  <td className={tdCls}>
                    <Badge className={STATUS_STYLE[r.status]}>{STATUS_LABEL[r.status]}</Badge>
                  </td>
                  <td className={`${tdCls} text-right`}>
                    <Button variant="outline" size="sm" onClick={() => openReview(r)}>
                      <i className="bi bi-eye" /> Review
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableShell>
      )}

      {/* ------------------------------ review drawer ------------------------------ */}
      <Drawer
        open={!!selected}
        onClose={() => setSelected(null)}
        title="Review CCTV request"
        subtitle={selected?.referenceId}
        wide
        footer={
          selected ? (
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button variant="accent" size="sm" className="h-10" disabled={busy} onClick={() => setDecision({ status: "REJECTED", label: "Reject request" })}>
                <i className="bi bi-x-circle" /> Reject
              </Button>
              <Button variant="outline" size="sm" className="h-10" disabled={busy} onClick={() => setDecision({ status: "MORE_INFO", label: "Request more information" })}>
                <i className="bi bi-question-circle" /> Request more info
              </Button>
              <Button size="sm" className="h-10" disabled={busy} onClick={() => setDecision({ status: "APPROVED", label: "Approve request" })}>
                <i className="bi bi-check-lg" /> Approve
              </Button>
            </div>
          ) : undefined
        }
      >
        {selected && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-sm font-semibold text-ink">{selected.referenceId}</span>
              <Badge className={STATUS_STYLE[selected.status]}>{STATUS_LABEL[selected.status]}</Badge>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <IdentityCard label="Requesting student" person={selected.student} fallback={selected.studentName ?? selected.studentId} />
              <div className="rounded-lg border border-line bg-cloud p-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Incident</p>
                <dl className="mt-3 space-y-2.5 text-sm">
                  <div><dt className="text-xs text-muted">Approximate location</dt><dd className="font-semibold text-ink">{selected.location}</dd></div>
                  <div><dt className="text-xs text-muted">Requested date</dt><dd className="font-semibold text-ink">{formatDate(selected.date)}</dd></div>
                  <div><dt className="text-xs text-muted">Time range</dt><dd className="font-semibold text-ink">{selected.timeRange}</dd></div>
                  <div><dt className="text-xs text-muted">Linked report</dt><dd className="font-mono text-xs font-semibold text-ink">{selected.report?.trackingId ?? selected.reportId ?? "—"}</dd></div>
                </dl>
              </div>
            </div>
            <div className="rounded-lg border border-line p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Student&apos;s reason</p>
              <p className="mt-2 text-sm leading-relaxed text-ink">{selected.reason}</p>
            </div>

            <label className="block">
              <span className="mb-1.5 block text-sm font-semibold text-ink">Decision note</span>
              <textarea
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Required when rejecting or requesting more information. Shared with the student."
                className="w-full resize-y rounded-md border border-line bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-slate-400 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
              />
            </label>

            <PageNote>
              Approving records the decision only. The security office retrieves footage separately; students never receive or view footage.
            </PageNote>
          </div>
        )}
      </Drawer>

      <ConfirmDialog
        open={!!decision}
        title={decision ? `${decision.label}?` : ""}
        message={
          decision?.status === "APPROVED"
            ? `${selected?.referenceId} will be marked approved and the student notified.`
            : `${selected?.referenceId} will be marked “${decision ? STATUS_LABEL[decision.status] : ""}” and the student notified with your note.`
        }
        confirmLabel={decision?.label ?? "Confirm"}
        danger={decision?.status === "REJECTED"}
        loading={busy}
        onConfirm={decide}
        onCancel={() => setDecision(null)}
      />
    </div>
  );
}
