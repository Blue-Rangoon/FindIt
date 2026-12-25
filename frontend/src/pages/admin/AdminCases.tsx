import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Button, EmptyState, PageHeader, RecoveryBadge, SkeletonRows } from "../../components/ui";
import { useToast } from "../../context/AppContext";
import {
  apiErrorMessage,
  fetchAdminCases,
  RECEIVABLE_STATUSES,
  TERMINAL_STATUSES,
  type AdminCaseRow,
} from "../../services/data";
import type { RecoveryStatus } from "../../types";
import { timeAgo } from "../../types";
import { PersonCell, SearchInput, TableShell, Tabs, tdCls, thCls } from "./adminShared";

export type CaseTab = "receipts" | "verification" | "ready" | "closed" | "all";

const TAB_STATUSES: Record<CaseTab, RecoveryStatus[] | null> = {
  receipts: RECEIVABLE_STATUSES,
  verification: ["ITEM_RECEIVED"],
  ready: ["READY_FOR_COLLECTION"],
  closed: TERMINAL_STATUSES,
  all: null,
};

const TITLES: Record<CaseTab, { title: string; subtitle: string }> = {
  receipts: { title: "Physical item receipts", subtitle: "Finder responses where the item has not yet been received at the office." },
  verification: { title: "Verification", subtitle: "Items received from finders that must be checked against the lost report." },
  ready: { title: "Collection management", subtitle: "Verified items waiting for their owners to collect them with a university ID." },
  closed: { title: "Closed cases", subtitle: "Collected, rejected and cancelled recovery cases." },
  all: { title: "Recovery cases", subtitle: "Every recovery case across the platform." },
};

export default function AdminCases({ initialTab = "all" }: { initialTab?: CaseTab }) {
  const { push } = useToast();
  const [cases, setCases] = useState<AdminCaseRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<CaseTab>(initialTab);
  const [search, setSearch] = useState("");

  useEffect(() => setTab(initialTab), [initialTab]);

  useEffect(() => {
    let live = true;
    fetchAdminCases()
      .then((c) => live && setCases(c))
      .catch((e) => live && push("error", "Could not load cases", apiErrorMessage(e)))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [push]);

  const countFor = (t: CaseTab) => {
    const s = TAB_STATUSES[t];
    return s ? cases.filter((c) => s.includes(c.status)).length : cases.length;
  };

  const visible = useMemo(() => {
    const s = TAB_STATUSES[tab];
    const q = search.trim().toLowerCase();
    return cases.filter((c) => {
      if (s && !s.includes(c.status)) return false;
      if (!q) return true;
      return [c.trackingId, c.report?.title ?? "", c.owner?.name ?? "", c.finder?.name ?? "", c.owner?.rollNumber ?? "", c.finder?.rollNumber ?? ""]
        .some((v) => v.toLowerCase().includes(q));
    });
  }, [cases, tab, search]);

  const head = TITLES[tab];

  return (
    <div className="animate-rise">
      <PageHeader title={head.title} subtitle={head.subtitle} />

      <div className="mb-5 space-y-4 rounded-xl border border-line bg-surface p-4">
        <Tabs<CaseTab>
          value={tab}
          onChange={setTab}
          items={[
            { value: "receipts", label: "Awaiting receipt", count: countFor("receipts") },
            { value: "verification", label: "Verification", count: countFor("verification") },
            { value: "ready", label: "Ready for collection", count: countFor("ready") },
            { value: "closed", label: "Closed", count: countFor("closed") },
            { value: "all", label: "All cases", count: countFor("all") },
          ]}
        />
        <SearchInput value={search} onChange={setSearch} placeholder="Search case ID, item, owner or finder name…" />
      </div>

      {loading ? (
        <SkeletonRows count={5} />
      ) : visible.length === 0 ? (
        <EmptyState icon="bi-diagram-3" title="Nothing in this queue" message="No recovery cases match this view right now." />
      ) : (
        <TableShell>
          <table className="w-full min-w-[980px]">
            <thead className="border-b border-line">
              <tr>
                <th className={thCls}>Case</th>
                <th className={thCls}>Item</th>
                <th className={thCls}>Owner (lost)</th>
                <th className={thCls}>Finder</th>
                <th className={thCls}>Stage</th>
                <th className={thCls}>Updated</th>
                <th className={`${thCls} text-right`}>Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {visible.map((c) => (
                <tr key={c.id} className="hover:bg-cloud/60">
                  <td className={`${tdCls} font-mono text-xs font-semibold text-ink`}>{c.trackingId}</td>
                  <td className={tdCls}>
                    <span className="block max-w-[200px] truncate font-semibold text-ink">{c.report?.title ?? "—"}</span>
                    <span className="text-xs text-muted">{c.report?.trackingId ?? ""}</span>
                  </td>
                  <td className={tdCls}><PersonCell person={c.owner} fallback={c.ownerId} /></td>
                  <td className={tdCls}><PersonCell person={c.finder} fallback={c.finderId} /></td>
                  <td className={tdCls}><RecoveryBadge status={c.status} /></td>
                  <td className={`${tdCls} whitespace-nowrap text-muted`}>{timeAgo(c.updatedAt)}</td>
                  <td className={`${tdCls} text-right`}>
                    <Link to={`/admin/cases/${c.id}`}>
                      <Button variant="outline" size="sm">
                        <i className="bi bi-arrow-right-circle" /> Manage
                      </Button>
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableShell>
      )}
    </div>
  );
}
