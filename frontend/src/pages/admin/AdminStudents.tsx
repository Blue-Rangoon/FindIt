import { useEffect, useMemo, useState } from "react";
import { Avatar, Badge, Button, ConfirmDialog, EmptyState, PageHeader, SkeletonRows, StatCard } from "../../components/ui";
import { useAuth, useToast } from "../../context/AppContext";
import { adminSetStudentStatus, apiErrorMessage, fetchStudents } from "../../services/data";
import { formatDate, type User } from "../../types";
import { PageNote, SearchInput, StatusPill, TableShell, tdCls, thCls } from "./adminShared";

export default function AdminStudents() {
  const { user } = useAuth();
  const { push } = useToast();
  const [students, setStudents] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [target, setTarget] = useState<User | null>(null);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    setStudents(await fetchStudents());
    setLoading(false);
  };

  useEffect(() => {
    load().catch((e) => {
      push("error", "Could not load the directory", apiErrorMessage(e));
      setLoading(false);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [push]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return students;
    return students.filter((s) =>
      [s.name, s.email, s.rollNumber, s.department, s.anonymousId].some((v) => v.toLowerCase().includes(q))
    );
  }, [students, search]);

  const toggle = async () => {
    if (!target || !user) return;
    const next = target.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE";
    setBusy(true);
    try {
      await adminSetStudentStatus(target.id, next, user);
      push("success", next === "SUSPENDED" ? "Account suspended" : "Account reactivated", target.email);
      setTarget(null);
      await load();
    } catch (e) {
      push("error", "Update failed", apiErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="animate-rise">
      <PageHeader title="Student directory" subtitle="Authorised administrator view. Real names, emails and roll numbers are never shown to students." />

      <div className="mb-6 grid grid-cols-3 gap-4">
        <StatCard icon="bi-people" label="Students" value={students.length} />
        <StatCard icon="bi-person-check" label="Active" value={students.filter((s) => s.status === "ACTIVE").length} tone="green" />
        <StatCard icon="bi-person-x" label="Suspended" value={students.filter((s) => s.status === "SUSPENDED").length} tone="red" />
      </div>

      <div className="mb-5">
        <SearchInput value={search} onChange={setSearch} placeholder="Search name, email, roll number, department…" />
      </div>

      {loading ? (
        <SkeletonRows count={6} />
      ) : visible.length === 0 ? (
        <EmptyState icon="bi-people" title="No students found" message="No student accounts match your search." />
      ) : (
        <TableShell>
          <table className="w-full min-w-[960px]">
            <thead className="border-b border-line">
              <tr>
                <th className={thCls}>Student</th>
                <th className={thCls}>University email</th>
                <th className={thCls}>Roll no.</th>
                <th className={thCls}>Department</th>
                <th className={thCls}>Anonymous ID</th>
                <th className={thCls}>Account</th>
                <th className={`${thCls} text-right`}>Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {visible.map((s) => (
                <tr key={s.id} className="hover:bg-cloud/60">
                  <td className={tdCls}>
                    <span className="flex items-center gap-2.5">
                      <Avatar name={s.name} size="sm" />
                      <span>
                        <span className="block font-semibold text-ink">{s.name}</span>
                        <span className="block text-xs text-muted">Joined {formatDate(s.createdAt)}</span>
                      </span>
                    </span>
                  </td>
                  <td className={`${tdCls} text-muted`}>{s.email}</td>
                  <td className={`${tdCls} font-mono text-xs font-semibold text-ink`}>{s.rollNumber}</td>
                  <td className={`${tdCls} text-muted`}>{s.department}</td>
                  <td className={tdCls}>
                    <Badge className="border-line bg-cloud text-muted">{s.anonymousId}</Badge>
                  </td>
                  <td className={tdCls}><StatusPill status={s.status} /></td>
                  <td className={`${tdCls} text-right`}>
                    <Button variant={s.status === "ACTIVE" ? "outline" : "primary"} size="sm" onClick={() => setTarget(s)}>
                      {s.status === "ACTIVE" ? "Suspend" : "Reactivate"}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableShell>
      )}

      <div className="mt-6">
        <PageNote>Suspended students cannot sign in. Their existing reports remain visible to the office.</PageNote>
      </div>

      <ConfirmDialog
        open={!!target}
        title={target?.status === "ACTIVE" ? "Suspend this account?" : "Reactivate this account?"}
        message={`${target?.name} (${target?.rollNumber}, ${target?.email}) will be ${target?.status === "ACTIVE" ? "unable to sign in" : "able to sign in again"}. This is recorded in the audit log.`}
        confirmLabel={target?.status === "ACTIVE" ? "Suspend account" : "Reactivate account"}
        danger={target?.status === "ACTIVE"}
        loading={busy}
        onConfirm={toggle}
        onCancel={() => setTarget(null)}
      />
    </div>
  );
}
