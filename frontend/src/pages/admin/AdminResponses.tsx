import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Badge, Button, EmptyState, PageHeader, SkeletonRows } from "../../components/ui";
import { useToast } from "../../context/AppContext";
import { apiErrorMessage, fetchAdminResponses, type AdminResponseRow } from "../../services/data";
import { formatDateTime } from "../../types";
import { IdentityCard, PageNote, SearchInput } from "./adminShared";

export default function AdminResponses() {
  const { push } = useToast();
  const [rows, setRows] = useState<AdminResponseRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  useEffect(() => {
    let live = true;
    fetchAdminResponses()
      .then((r) => live && setRows(r))
      .catch((e) => live && push("error", "Could not load responses", apiErrorMessage(e)))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [push]);

  const q = search.trim().toLowerCase();
  const filtered = rows.filter(
    (r) =>
      !q ||
      [r.referenceId, r.report?.title ?? "", r.report?.trackingId ?? "", r.finder?.name ?? "", r.finder?.rollNumber ?? "", r.description]
        .some((v) => v.toLowerCase().includes(q))
  );

  return (
    <div className="animate-rise">
      <PageHeader
        title="Finder responses"
        subtitle="Every finder response with the finder's identity, the owner and the item. Confirm receipt from the linked recovery case."
        action={<SearchInput value={search} onChange={setSearch} placeholder="Search finder, roll no, item…" />}
      />

      {loading ? (
        <SkeletonRows count={4} />
      ) : filtered.length === 0 ? (
        <EmptyState icon="bi-reply-all" title="No finder responses" message="Responses appear here as students report finding lost items." />
      ) : (
        <ul className="space-y-5">
          {filtered.map((r) => (
            <li key={r.id} className="grid gap-5 rounded-xl border border-line bg-surface p-5 lg:grid-cols-5">
              <div className="space-y-3 lg:col-span-2">
                <IdentityCard label="Finder" person={r.finder} fallback={r.finderAnonymousId} />
              </div>
              <div className="space-y-4 lg:col-span-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge className="border-indigo-200 bg-indigo-50 text-indigo-700">{r.status.replace(/_/g, " ")}</Badge>
                  <span className="font-mono text-xs text-muted">{r.referenceId}</span>
                  <span className="ml-auto text-xs text-muted">{formatDateTime(r.createdAt)}</span>
                </div>
                {r.report && (
                  <div className="rounded-lg border border-line p-4">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Responding to</p>
                    <Link to={`/reports/${r.report.id}`} className="mt-1 block font-semibold text-brand-dark hover:underline">
                      {r.report.title} <span className="font-normal text-muted">({r.report.trackingId})</span>
                    </Link>
                    <p className="mt-1 text-xs text-muted">
                      Owner: {r.owner ? `${r.owner.name} · ${r.owner.rollNumber} · ${r.owner.email}` : r.report.reporterAnonymousId}
                    </p>
                  </div>
                )}
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Finder description</p>
                  <p className="mt-1 text-sm leading-relaxed text-ink">{r.description}</p>
                  {r.additionalInfo && <p className="mt-2 text-sm text-muted">{r.additionalInfo}</p>}
                </div>
                {r.imageUrl && (
                  <img src={r.imageUrl} alt="Photograph of the found item" className="max-h-56 rounded-lg border border-line object-cover" />
                )}
                <div className="flex flex-wrap items-center gap-2 border-t border-line pt-4">
                  {r.caseId ? (
                    <Link to={`/admin/cases/${r.caseId}`}>
                      <Button size="sm">
                        <i className="bi bi-diagram-3" /> Open recovery case
                      </Button>
                    </Link>
                  ) : (
                    <span className="text-xs text-muted">No recovery case linked.</span>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-6">
        <PageNote>Finder and owner identities are visible to administrators only and are never shown to students.</PageNote>
      </div>
    </div>
  );
}
