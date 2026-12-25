import { useState } from "react";
import { Badge, Button, ConfirmDialog, PageHeader } from "../../components/ui";
import { useAuth } from "../../context/AppContext";
import { API_BASE_URL } from "../../api/client";
import { isDemo } from "../../services/data";
import { UNIVERSITY_DOMAIN } from "../../utils/config";
import { PageNote } from "./adminShared";

export default function AdminSettings() {
  const { reconnect, resetDemo, theme, toggleTheme, user } = useAuth();
  const [checking, setChecking] = useState(false);
  const [confirmRestore, setConfirmRestore] = useState(false);
  const offline = isDemo();

  const onReconnect = async () => {
    setChecking(true);
    await reconnect();
    setChecking(false);
  };

  return (
    <div className="animate-rise">
      <PageHeader title="Settings" subtitle="Connection, appearance and local data for the Admin Portal." />

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-line bg-surface p-5 sm:p-6">
          <h2 className="flex items-center gap-2 text-base font-bold text-ink">
            <i className="bi bi-hdd-network text-brand" /> Backend connection
          </h2>
          <dl className="mt-4 space-y-3 text-sm">
            <div className="flex items-center justify-between gap-4">
              <dt className="text-muted">API base URL</dt>
              <dd className="truncate font-mono text-xs font-semibold text-ink">{API_BASE_URL}</dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-muted">Data source</dt>
              <dd>
                {offline ? (
                  <Badge className="border-amber-200 bg-amber-50 text-amber-700">Offline — local sample data</Badge>
                ) : (
                  <Badge className="border-emerald-200 bg-emerald-50 text-emerald-700">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Live backend
                  </Badge>
                )}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-muted">Admin email domain</dt>
              <dd className="font-mono text-xs font-semibold text-ink">@{UNIVERSITY_DOMAIN}</dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-muted">Signed in as</dt>
              <dd className="text-right font-semibold text-ink">{user?.name}<span className="block text-xs font-normal text-muted">{user?.email}</span></dd>
            </div>
          </dl>
          <div className="mt-5 flex flex-wrap gap-2">
            <Button onClick={onReconnect} loading={checking}>
              <i className="bi bi-arrow-repeat" /> Reconnect to backend
            </Button>
          </div>
          <p className="mt-4 text-xs leading-relaxed text-muted">
            Set <code className="rounded bg-cloud px-1 py-0.5 font-semibold">VITE_API_BASE_URL</code> in <code className="rounded bg-cloud px-1 py-0.5 font-semibold">.env</code> to point at the Flask backend.
            Reconnecting reloads every admin list from the server.
          </p>
        </section>

        <section className="rounded-xl border border-line bg-surface p-5 sm:p-6">
          <h2 className="flex items-center gap-2 text-base font-bold text-ink">
            <i className="bi bi-palette text-brand" /> Appearance &amp; local data
          </h2>
          <div className="mt-4 flex items-center justify-between gap-4 rounded-lg border border-line p-4">
            <div>
              <p className="text-sm font-semibold text-ink">{theme === "dark" ? "Dark theme" : "Light theme"}</p>
              <p className="text-xs text-muted">Saved on this device.</p>
            </div>
            <Button variant="outline" onClick={toggleTheme}>
              <i className={`bi ${theme === "dark" ? "bi-sun" : "bi-moon-stars"}`} /> Switch theme
            </Button>
          </div>
          {offline && (
            <div className="mt-4 rounded-lg border border-line p-4">
              <p className="text-sm font-semibold text-ink">Restore sample dataset</p>
              <p className="mt-1 text-xs text-muted">
                Used only while the backend is unreachable. Restoring resets the locally stored sample records to their original state.
              </p>
              <Button variant="outline" size="sm" className="mt-3" onClick={() => setConfirmRestore(true)}>
                <i className="bi bi-arrow-counterclockwise" /> Restore sample dataset
              </Button>
            </div>
          )}
        </section>
      </div>

      <div className="mt-6">
        <PageNote>Administrator sessions end when you sign out. Every change made here is recorded in the audit log.</PageNote>
      </div>

      <ConfirmDialog
        open={confirmRestore}
        title="Restore the sample dataset?"
        message="All locally stored sample reports, cases and notifications will be replaced with the original sample records. Live backend data is not affected."
        confirmLabel="Restore"
        danger
        onConfirm={() => {
          resetDemo();
          setConfirmRestore(false);
        }}
        onCancel={() => setConfirmRestore(false)}
      />
    </div>
  );
}
