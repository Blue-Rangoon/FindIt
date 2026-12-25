import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Badge, Button, ConfirmDialog, EmptyState, PageHeader, RecoveryBadge, RecoveryTimeline, SkeletonRows, TypeBadge } from "../../components/ui";
import { useAuth, useToast } from "../../context/AppContext";
import {
  adminAddNote,
  adminCloseCollected,
  adminReceiveItem,
  adminRejectCase,
  adminVerifyItem,
  apiErrorMessage,
  fetchAdminCase,
  fetchAdminResponses,
  type AdminCaseRow,
  type AdminResponseRow,
} from "../../services/data";
import { formatDate, formatDateTime, type RecoveryStatus, type User } from "../../types";
import { cn } from "../../utils/cn";
import { IdentityCard, ReasonModal } from "./adminShared";

type StageKind = "receive" | "verify" | "collect";

const STAGES: Record<StageKind, { step: string; title: string; hint: string; checks: string[]; primary: string; reject: string }> = {
  receive: {
    step: "Step 1 of 3",
    title: "Receive item from finder",
    hint: "Tick once the finder has physically handed the item to the office and you have checked their university ID.",
    checks: [
      "Finder's university ID checked against the student directory",
      "Item physically received at the Lost & Found office",
    ],
    primary: "Tick — item received from finder",
    reject: "Reject — item not received",
  },
  verify: {
    step: "Step 2 of 3",
    title: "Verify against the lost report",
    hint: "Compare the received item with the owner's lost report. Confirming notifies the owner that the item is ready for collection.",
    checks: [
      "Item matches the description in the lost report",
      "Photograph and identifying marks match the owner's details",
      "Confirmed this is the exact item (not a similar one)",
    ],
    primary: "Verified — this is the exact item",
    reject: "Reject — not the exact item",
  },
  collect: {
    step: "Step 3 of 3",
    title: "Collection and close",
    hint: "The owner comes to the office with a university ID. Verify identity and ownership evidence before handing the item back.",
    checks: [
      "Owner's university ID verified in person",
      "Ownership evidence checked (receipt, serial number or unique details)",
      "Item physically handed back to its owner",
    ],
    primary: "Close case — Collected: handed item back to owner",
    reject: "Reject — claim invalid",
  },
};

const CONFIRM: Record<StageKind, { title: string; message: string; confirm: string; danger?: boolean }> = {
  receive: {
    title: "Confirm item received from finder?",
    message: "This records that the office physically received the item and verified the finder. The case moves to verification.",
    confirm: "Yes, item received",
  },
  verify: {
    title: "Confirm this is the exact item?",
    message: "The owner will be notified that the item is ready for collection at the Lost & Found office with a university ID.",
    confirm: "Notify owner — ready for collection",
  },
  collect: {
    title: "Close case as collected?",
    message: "This records “Collected - handed item back to owner”, marks the case COLLECTED and notifies both parties. This cannot be undone.",
    confirm: "Yes, close case",
    danger: false,
  },
};

const STAGE_FOR: Partial<Record<RecoveryStatus, StageKind>> = {
  ITEM_RECEIVED: "verify",
  READY_FOR_COLLECTION: "collect",
  OPEN: "receive",
  FINDER_RESPONDED: "receive",
  AWAITING_DEPOSIT: "receive",
};

export default function AdminCaseDetail() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const { push } = useToast();
  const [c, setC] = useState<AdminCaseRow | null>(null);
  const [response, setResponse] = useState<AdminResponseRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<{ kind: StageKind; checks: string[] } | null>(null);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    const [row, responses] = await Promise.all([fetchAdminCase(id), fetchAdminResponses()]);
    setC(row);
    setResponse(row?.responseId ? responses.find((r) => r.id === row.responseId) ?? null : null);
    setLoading(false);
  }, [id]);

  useEffect(() => {
    load().catch((e) => {
      push("error", "Could not load case", apiErrorMessage(e));
      setLoading(false);
    });
  }, [load, push]);

  /** Runs one admin action, then refreshes the case. */
  const perform = async (fn: (admin: User) => Promise<void>, success: string) => {
    if (!user) return;
    setBusy(true);
    try {
      await fn(user);
      push("success", success);
      setConfirm(null);
      setRejectOpen(false);
      setNoteOpen(false);
      await load();
    } catch (e) {
      push("error", "Action could not be completed", apiErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const runStage = (kind: StageKind, checks: string[]) => {
    if (!c) return;
    const caseId = c.id;
    const done: Record<StageKind, string> = {
      receive: "Item marked as received from the finder.",
      verify: "Item verified. The owner has been notified that it is ready for collection.",
      collect: "Case closed: collected - handed item back to owner.",
    };
    perform(
      (admin) => {
        if (kind === "receive") return adminReceiveItem(caseId, admin, checks);
        if (kind === "verify") return adminVerifyItem(caseId, admin, checks);
        return adminCloseCollected(caseId, admin, checks);
      },
      done[kind]
    );
  };

  if (loading) return <SkeletonRows count={5} />;
  if (!c) {
    return (
      <EmptyState
        icon="bi-question-circle"
        title="Case not found"
        message="This recovery case does not exist or has been removed."
        action={<Link to="/admin/cases" className="text-sm font-semibold text-brand-dark hover:underline">Back to recovery cases</Link>}
      />
    );
  }

  const stageKind = STAGE_FOR[c.status];
  const closed = !stageKind;

  return (
    <div className="animate-rise">
      <Link to="/admin/cases" className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink">
        <i className="bi bi-arrow-left" /> All recovery cases
      </Link>

      <div className="mt-4">
        <PageHeader
          title={c.trackingId}
          subtitle={`Opened ${formatDate(c.createdAt)} · Last updated ${formatDateTime(c.updatedAt)}`}
          action={
            <div className="flex items-center gap-2">
              <RecoveryBadge status={c.status} />
              {c.report && <TypeBadge type={c.report.type} />}
            </div>
          }
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        {/* ------------------------------ left column ------------------------------ */}
        <div className="min-w-0 space-y-6 lg:col-span-3">
          <section className="grid gap-4 sm:grid-cols-2">
            <IdentityCard label="Item owner (lost report)" person={c.owner} fallback={c.ownerId} />
            <IdentityCard label="Finder (found item)" person={c.finder} fallback={c.finderId} />
          </section>

          {c.report && (
            <section className="rounded-xl border border-line bg-surface p-5">
              <h2 className="text-sm font-bold text-ink">Reported item</h2>
              <div className="mt-4 flex flex-col gap-4 sm:flex-row">
                {c.report.imageUrl ? (
                  <img src={c.report.imageUrl} alt={c.report.title} className="aspect-[4/3] w-full shrink-0 rounded-lg border border-line object-cover sm:w-48" />
                ) : (
                  <div className="flex aspect-[4/3] w-full shrink-0 items-center justify-center rounded-lg border border-line bg-cloud text-3xl text-muted sm:w-48">
                    <i className="bi bi-image" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-ink">{c.report.title}</p>
                  <p className="mt-0.5 text-xs text-muted">
                    {c.report.trackingId} · {c.report.category} · {c.report.location}
                  </p>
                  <p className="mt-3 text-sm leading-relaxed text-muted">{c.report.description}</p>
                  {c.report.additionalInfo && (
                    <p className="mt-2 text-sm text-muted"><strong className="text-ink">Identifying details:</strong> {c.report.additionalInfo}</p>
                  )}
                </div>
              </div>
            </section>
          )}

          {response && (
            <section className="rounded-xl border border-line bg-surface p-5">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-bold text-ink">Finder response</h2>
                <Badge className="border-indigo-200 bg-indigo-50 text-indigo-700">{response.referenceId}</Badge>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-ink">{response.description}</p>
              {response.additionalInfo && <p className="mt-2 text-sm text-muted">{response.additionalInfo}</p>}
              {response.imageUrl && (
                <img src={response.imageUrl} alt="Photograph submitted by the finder" className="mt-4 max-h-64 rounded-lg border border-line object-cover" />
              )}
            </section>
          )}

          <section className="rounded-xl border border-line bg-surface p-5">
            <h2 className="mb-5 text-sm font-bold text-ink">Progress</h2>
            <RecoveryTimeline recoveryCase={c} />
          </section>

          <section className="rounded-xl border border-line bg-surface p-5">
            <h2 className="text-sm font-bold text-ink">Case history</h2>
            <ol className="mt-4 space-y-3">
              {[...c.history].reverse().map((e) => (
                <li key={e.id} className="rounded-lg border border-line p-3.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-ink">{e.label}</span>
                    <Badge className="border-line bg-cloud text-muted">{e.actor}</Badge>
                    <span className="ml-auto text-xs text-muted">{formatDateTime(e.createdAt)}</span>
                  </div>
                  <p className="mt-1 text-sm leading-relaxed text-muted">{e.description}</p>
                </li>
              ))}
            </ol>
          </section>
        </div>

        {/* ------------------------------ right column ----------------------------- */}
        <aside className="min-w-0 space-y-6 lg:col-span-2 lg:sticky lg:top-24 lg:self-start">
          {stageKind ? (
            <StagePanel
              key={c.status}
              kind={stageKind}
              busy={busy}
              onRequest={(kind, checks) => setConfirm({ kind, checks })}
              onReject={() => setRejectOpen(true)}
            />
          ) : (
            <section className={cn("rounded-xl border p-5", c.status === "COLLECTED" ? "border-emerald-200 bg-emerald-50" : "border-line bg-cloud")}>
              <p className="flex items-center gap-2 text-sm font-bold text-ink">
                <i className={cn("bi", c.status === "COLLECTED" ? "bi-check-circle-fill text-emerald-600" : "bi-x-circle-fill text-red-500")} />
                {c.status === "COLLECTED" ? "Case closed — collected" : `Case closed — ${RECOVERY_LABEL(c.status)}`}
              </p>
              <p className="mt-2 text-sm text-muted">No further handover actions are available for this case.</p>
            </section>
          )}

          <section className="rounded-xl border border-line bg-surface p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-ink">Admin notes</h2>
              <Button variant="outline" size="sm" disabled={closed && c.status !== "COLLECTED"} onClick={() => setNoteOpen(true)}>
                <i className="bi bi-journal-plus" /> Add note
              </Button>
            </div>
            {c.adminNotes ? (
              <p className="mt-3 rounded-lg bg-cloud p-3 text-sm leading-relaxed text-ink">{c.adminNotes}</p>
            ) : (
              <p className="mt-3 text-sm text-muted">No notes yet.</p>
            )}
          </section>

          <section className="rounded-xl border border-line bg-surface p-5">
            <h2 className="text-sm font-bold text-ink">Students in this case</h2>
            <ul className="mt-3 space-y-3 text-sm">
              <PartyRow label="Owner" person={c.owner} />
              <PartyRow label="Finder" person={c.finder} />
            </ul>
          </section>
        </aside>
      </div>

      {/* --------------------------------- dialogs --------------------------------- */}
      <ConfirmDialog
        open={!!confirm}
        title={confirm ? CONFIRM[confirm.kind].title : ""}
        message={confirm ? CONFIRM[confirm.kind].message : ""}
        confirmLabel={confirm ? CONFIRM[confirm.kind].confirm : "Confirm"}
        danger={confirm ? CONFIRM[confirm.kind].danger : false}
        loading={busy}
        onConfirm={() => confirm && runStage(confirm.kind, confirm.checks)}
        onCancel={() => setConfirm(null)}
      />
      <ReasonModal
        open={rejectOpen}
        title="Reject this case"
        label="Reason for rejection"
        hint="Shared with the owner and the finder. Be specific about what did not match or could not be verified."
        confirmLabel="Reject case"
        danger
        required
        onClose={() => setRejectOpen(false)}
        onSubmit={(reason) => perform((admin) => adminRejectCase(c.id, admin, reason), "Case rejected. Both parties have been notified.")}
      />
      <ReasonModal
        open={noteOpen}
        title="Add admin note"
        label="Note"
        hint="Notes are recorded in the case history and the audit log."
        confirmLabel="Save note"
        required
        onClose={() => setNoteOpen(false)}
        onSubmit={(note) => perform((admin) => adminAddNote(c.id, note, admin), "Note saved to the case history.")}
      />
    </div>
  );
}

function RECOVERY_LABEL(s: RecoveryStatus) {
  return s === "REJECTED" ? "rejected" : s === "CANCELLED" ? "cancelled" : s.toLowerCase().replace(/_/g, " ");
}

function PartyRow({ label, person }: { label: string; person?: User }) {
  return (
    <li className="flex items-center justify-between gap-3">
      <span className="text-muted">{label}</span>
      <span className="text-right">
        <span className="block font-semibold text-ink">{person?.name ?? "Unknown"}</span>
        <span className="block text-xs text-muted">{person ? `${person.rollNumber} · ${person.email}` : ""}</span>
      </span>
    </li>
  );
}

/** The one action panel that matches the case's current stage. Keyed by status so checks reset per stage. */
function StagePanel({
  kind,
  busy,
  onRequest,
  onReject,
}: {
  kind: StageKind;
  busy: boolean;
  onRequest: (kind: StageKind, checks: string[]) => void;
  onReject: () => void;
}) {
  const stage = STAGES[kind];
  const [checked, setChecked] = useState<boolean[]>([]);
  const allChecked = stage.checks.every((_, i) => checked[i]);
  const selected = stage.checks.filter((_, i) => checked[i]);
  const isReceive = kind === "receive";

  return (
    <section className="rounded-xl border border-brand/30 bg-surface p-5 shadow-sm">
      <p className="text-[11px] font-bold uppercase tracking-wider text-brand-dark">{stage.step}</p>
      <h2 className="mt-1 text-base font-bold text-ink">{stage.title}</h2>
      <p className="mt-1.5 text-xs leading-relaxed text-muted">{stage.hint}</p>

      <ul className="mt-4 space-y-2">
        {stage.checks.map((label, i) => (
          <li key={label}>
            <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-line p-3 transition-colors hover:border-brand/40">
              <input
                type="checkbox"
                checked={!!checked[i]}
                onChange={(e) =>
                  setChecked((prev) => {
                    const next = [...prev];
                    next[i] = e.target.checked;
                    return next;
                  })
                }
                className="mt-0.5 h-4 w-4 shrink-0 accent-[#0095FF]"
              />
              <span className="text-sm leading-snug text-ink">{label}</span>
            </label>
          </li>
        ))}
      </ul>

      <Button
        className="mt-4 h-auto min-h-11 w-full whitespace-normal py-2.5 text-left"
        disabled={!allChecked || busy}
        onClick={() => onRequest(kind, selected)}
      >
        <i className={cn("bi", kind === "collect" ? "bi-bag-check" : kind === "verify" ? "bi-patch-check" : "bi-check2-circle")} />
        {stage.primary}
      </Button>
      <Button variant="accent" className="mt-2 h-auto min-h-11 w-full whitespace-normal py-2.5" disabled={busy} onClick={onReject}>
        <i className="bi bi-x-circle" /> {stage.reject}
      </Button>
      {!allChecked && <p className="mt-2 text-center text-xs text-muted">Confirm every check above to continue.</p>}
      {isReceive && (
        <p className="mt-3 text-xs leading-relaxed text-muted">
          Only the finder&apos;s identity and the physical receipt are recorded here. The owner is not notified until the item is verified.
        </p>
      )}
    </section>
  );
}


