import { useEffect, useMemo, useState } from "react";
import { Badge, EmptyState, PageHeader, SkeletonRows } from "../../components/ui";
import { useToast } from "../../context/AppContext";
import { apiErrorMessage, fetchAuditLogs } from "../../services/data";
import { formatDateTime, type AuditLog } from "../../types";
import { SearchInput, TableShell, tdCls, thCls } from "./adminShared";

export default function AdminAudit() {
  const { push } = useToast();
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  useEffect(() => {
    let live = true;
    fetchAuditLogs()
      .then((l) => live && setLogs(l))
      .catch((e) => live && push("error", "Could not load audit logs", apiErrorMessage(e)))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [push]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return logs;
    return logs.filter((l) => [l.action, l.adminName, l.target, l.description].some((v) => v.toLowerCase().includes(q)));
  }, [logs, search]);

  return (
    <div className="animate-rise">
      <PageHeader title="Audit logs" subtitle="A record of every administrative action. Entries come from the backend and are never fabricated." />
      <div className="mb-5">
        <SearchInput value={search} onChange={setSearch} placeholder="Filter by action, admin, case or description…" />
      </div>
      {loading ? (
        <SkeletonRows count={6} />
      ) : visible.length === 0 ? (
        <EmptyState icon="bi-journal-text" title="No audit records" message="Administrative actions will be recorded here." />
      ) : (
        <TableShell>
          <table className="w-full min-w-[840px]">
            <thead className="border-b border-line">
              <tr>
                <th className={thCls}>Action</th>
                <th className={thCls}>Administrator</th>
                <th className={thCls}>Related case / ID</th>
                <th className={thCls}>Description</th>
                <th className={thCls}>Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {visible.map((l) => (
                <tr key={l.id} className="hover:bg-cloud/60">
                  <td className={tdCls}>
                    <Badge className="border-line bg-cloud text-ink">{l.action.replace(/_/g, " ").toLowerCase()}</Badge>
                  </td>
                  <td className={`${tdCls} font-medium text-ink`}>{l.adminName}</td>
                  <td className={`${tdCls} font-mono text-xs text-muted`}>{l.target}</td>
                  <td className={`${tdCls} text-muted`}>{l.description}</td>
                  <td className={`${tdCls} whitespace-nowrap text-muted`}>{formatDateTime(l.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableShell>
      )}
    </div>
  );
}
