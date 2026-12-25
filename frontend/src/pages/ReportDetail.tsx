import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Footer, Navbar } from "../components/layout";
import { ReportCard } from "../components/ReportCard";
import { Avatar, Badge, Button, EmptyState, Field, ImageUpload, Modal, SkeletonRows, TypeBadge, inputCls } from "../components/ui";
import { useAuth, useToast } from "../context/AppContext";
import {
  apiErrorMessage,
  fetchReport,
  fetchReports,
  fetchResponses,
  submitCctvRequest,
  submitClaim,
  submitFinderResponse,
  uploadImage,
} from "../services/data";
import { REPORT_STATUS_META, formatDate, formatDateTime, type FinderResponse, type Report } from "../types";
import { cn } from "../utils/cn";

export default function ReportDetail() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [report, setReport] = useState<Report | null>(null);
  const [responses, setResponses] = useState<FinderResponse[]>([]);
  const [matches, setMatches] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [modal, setModal] = useState<"respond" | "claim" | "cctv" | null>(null);

  const load = async () => {
    if (!id) return;
    setLoading(true);
    try {
      const r = await fetchReport(id);
      if (!r) {
        setNotFound(true);
        return;
      }
      setReport(r);
      setResponses(await fetchResponses(id));
      // Possible matches: opposite type, same category.
      const all = await fetchReports({ type: r.type === "LOST" ? "FOUND" : "LOST", category: r.category });
      setMatches(all.filter((m) => m.id !== r.id).slice(0, 3));
    } catch {
      setNotFound(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const requireAuth = () => {
    if (!user) {
      toast.push("info", "Log in required", "Please log in or create an account to continue.");
      navigate("/login");
      return false;
    }
    return true;
  };

  const isOwn = user && report && user.id === report.reporterId;

  return (
    <div className="min-h-screen bg-cloud">
      <Navbar />
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <Link to={user ? "/app/browse" : "/#recent"} className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink">
          <i className="bi bi-arrow-left" /> Back to reports
        </Link>

        {loading ? (
          <div className="mt-6 grid gap-8 lg:grid-cols-5">
            <div className="skeleton aspect-[4/3] rounded-xl lg:col-span-3" />
            <div className="lg:col-span-2"><SkeletonRows count={6} /></div>
          </div>
        ) : notFound || !report ? (
          <div className="mt-8">
            <EmptyState
              icon="bi-question-circle"
              title="Report not found"
              message="This report may have been removed or the link is incorrect."
              action={<Button onClick={() => navigate(user ? "/app/browse" : "/")}>Back to feed</Button>}
            />
          </div>
        ) : (
          <div className="animate-rise mt-6 grid gap-8 lg:grid-cols-5">
            {/* ------------------------- left: photo + details ------------------------- */}
            <div className="lg:col-span-3">
              <div className="overflow-hidden rounded-xl border border-line bg-surface">
                {report.imageUrl ? (
                  <img src={report.imageUrl} alt={report.title} className="aspect-[4/3] w-full object-cover" />
                ) : (
                  <div className="flex aspect-[4/3] w-full items-center justify-center bg-cloud text-7xl text-slate-300">
                    <i className="bi bi-box-seam" />
                  </div>
                )}
              </div>

              <div className="mt-6 rounded-xl border border-line bg-surface p-5 sm:p-6">
                <div className="flex flex-wrap items-center gap-2">
                  <TypeBadge type={report.type} />
                  <Badge className={REPORT_STATUS_META[report.status].classes}>{REPORT_STATUS_META[report.status].label}</Badge>
                  {report.origin === "OFFICE" && (
                    <Badge className="border-slate-200 bg-cloud text-slate-600"><i className="bi bi-building" /> Registered by office</Badge>
                  )}
                </div>
                <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-ink">{report.title}</h1>
                <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-muted">{report.description}</p>
                {report.additionalInfo && (
                  <div className="mt-4 rounded-lg bg-cloud p-4">
                    <p className="text-xs font-bold uppercase tracking-wide text-muted">Additional information</p>
                    <p className="mt-1 text-sm text-ink">{report.additionalInfo}</p>
                  </div>
                )}

                <dl className="mt-6 grid gap-4 border-t border-line pt-5 text-sm sm:grid-cols-2">
                  <Meta icon="bi-geo-alt" label="Location" value={report.location} />
                  <Meta icon="bi-calendar-event" label={report.type === "LOST" ? "Date lost" : "Date found"} value={`${formatDate(report.date)}${report.time ? ` · ${report.time}` : ""}`} />
                  <Meta icon="bi-tag" label="Category" value={report.category} />
                  <Meta icon="bi-hash" label="Tracking ID" value={report.trackingId} mono />
                  <Meta icon="bi-person-badge" label="Reported by" value={`Anonymous · ${report.reporterAnonymousId}`} />
                  <Meta icon="bi-clock" label="Published" value={formatDateTime(report.createdAt)} />
                </dl>
                <p className="mt-5 flex items-start gap-2 rounded-lg border border-brand/20 bg-brand-soft px-3.5 py-3 text-xs leading-relaxed text-brand-dark">
                  <i className="bi bi-shield-lock-fill mt-0.5" />
                  The reporter&apos;s real identity is private. All contact happens anonymously through FindIt and the Lost &amp; Found office.
                </p>
              </div>

              {/* Responses (visible to the report owner) */}
              {isOwn && (
                <div className="mt-6 rounded-xl border border-line bg-surface p-5 sm:p-6">
                  <h2 className="flex items-center gap-2 text-base font-bold text-ink">
                    <i className="bi bi-reply-all text-brand" /> Responses to your report ({responses.length})
                  </h2>
                  {responses.length === 0 ? (
                    <p className="mt-3 text-sm text-muted">No responses yet. When a student responds, it will appear here.</p>
                  ) : (
                    <ul className="mt-4 space-y-4">
                      {responses.map((r) => (
                        <li key={r.id} className="rounded-lg border border-line p-4">
                          <div className="flex flex-wrap items-center gap-2">
                            <Avatar name={r.finderAnonymousId} size="sm" />
                            <span className="text-sm font-bold text-ink">{r.finderAnonymousId}</span>
                            <Badge className="border-indigo-200 bg-indigo-50 text-indigo-700">{r.status.replace("_", " ")}</Badge>
                            <span className="ml-auto text-xs text-muted">{formatDateTime(r.createdAt)}</span>
                          </div>
                          <p className="mt-2 text-sm leading-relaxed text-muted">{r.description}</p>
                          {r.imageUrl && <img src={r.imageUrl} alt="Found item" className="mt-3 max-h-48 rounded-lg border border-line object-cover" />}
                          <p className="mt-2 text-xs text-muted">Reference: {r.referenceId}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            {/* ------------------------- right: actions ------------------------- */}
            <aside className="space-y-5 lg:col-span-2">
              <div className="rounded-xl border border-line bg-surface p-5">
                <h2 className="text-base font-bold text-ink">Take action</h2>
                {user?.role === "ADMIN" ? (
                  <div className="mt-3 rounded-lg bg-cloud p-4 text-sm text-muted">
                    <i className="bi bi-shield-check mr-1.5 text-brand" />
                    You are viewing this as an administrator. Manage recovery cases, handovers and moderation from the{" "}
                    <Link to="/admin/cases" className="font-semibold text-brand-dark hover:underline">admin dashboard</Link>.
                  </div>
                ) : isOwn ? (
                  <div className="mt-3 rounded-lg bg-cloud p-4 text-sm text-muted">
                    <i className="bi bi-info-circle mr-1.5 text-brand" />
                    This is your own report. Responses from other students will appear here, and recovery cases will be
                    tracked under <Link to="/app/recovery" className="font-semibold text-brand-dark hover:underline">Recovery Tracking</Link>.
                  </div>
                ) : report.status === "RESOLVED" || report.status === "CLOSED" || report.status === "ARCHIVED" ? (
                  <p className="mt-3 text-sm text-muted">This report is {report.status.toLowerCase()} and no longer accepts responses.</p>
                ) : report.type === "LOST" ? (
                  <>
                    <p className="mt-2 text-sm text-muted">Found this item? Submit a finder response and the office will coordinate a verified handover.</p>
                    <Button className="mt-4 w-full" size="lg" onClick={() => requireAuth() && setModal("respond")}>
                      <i className="bi bi-hand-thumbs-up" /> I Found This Item
                    </Button>
                  </>
                ) : (
                  <>
                    <p className="mt-2 text-sm text-muted">Believe this is your item? Submit an ownership claim and the office will verify it.</p>
                    <Button className="mt-4 w-full" size="lg" onClick={() => requireAuth() && setModal("claim")}>
                      <i className="bi bi-patch-check" /> I Believe This Is My Item
                    </Button>
                  </>
                )}
                <Button
                  variant="outline"
                  className="mt-2.5 w-full"
                  onClick={() => requireAuth() && setModal("cctv")}
                >
                  <i className="bi bi-camera-video" /> Request CCTV Review
                </Button>
                <p className="mt-3 text-xs leading-relaxed text-muted">
                  <i className="bi bi-shield-check mr-1 text-brand" />
                  CCTV footage is reviewed by the office only — students never access raw footage.
                </p>
              </div>

              {matches.length > 0 && (
                <div>
                  <h2 className="mb-3 flex items-center gap-2 text-base font-bold text-ink">
                    <i className="bi bi-stars text-brand" /> Possible matches
                  </h2>
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                    {matches.map((m) => (
                      <ReportCard key={m.id} report={m} />
                    ))}
                  </div>
                </div>
              )}
            </aside>
          </div>
        )}
      </main>

      <Footer />

      {/* --------------------------- response modal --------------------------- */}
      {report && (
        <FinderResponseModal
          open={modal === "respond"}
          report={report}
          onClose={() => setModal(null)}
          onDone={(ref) => {
            setModal(null);
            toast.push("success", "Finder response submitted", `Reference ID: ${ref}. The owner has been notified.`);
            load();
          }}
        />
      )}
      {report && (
        <ClaimModal
          open={modal === "claim"}
          report={report}
          onClose={() => setModal(null)}
          onDone={(tracking) => {
            setModal(null);
            toast.push("success", "Claim submitted", `Recovery case ${tracking} created. The office will review your claim.`);
            load();
          }}
        />
      )}
      {report && (
        <CctvModal
          open={modal === "cctv"}
          report={report}
          onClose={() => setModal(null)}
          onDone={(ref) => {
            setModal(null);
            toast.push("success", "CCTV request submitted", `Reference ${ref}. The office will review your request.`);
          }}
        />
      )}
    </div>
  );
}

function Meta({ icon, label, value, mono }: { icon: string; label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <dt className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted">
        <i className={`bi ${icon} text-brand`} /> {label}
      </dt>
      <dd className={cn("mt-1 text-sm font-medium text-ink", mono && "font-mono")}>{value}</dd>
    </div>
  );
}

/* ------------------------- finder response form ------------------------ */

function FinderResponseModal({
  open,
  report,
  onClose,
  onDone,
}: {
  open: boolean;
  report: Report;
  onClose: () => void;
  onDone: (ref: string) => void;
}) {
  const { user } = useAuth();
  const [imageUrl, setImageUrl] = useState<string | undefined>();
  const [imageFile, setImageFile] = useState<File | undefined>();
  const [error, setError] = useState<string>();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<{ description: string; additionalInfo: string }>();

  const onSubmit = async (values: { description: string; additionalInfo: string }) => {
    if (!user) return;
    setError(undefined);
    try {
      const finalImage = imageFile ? await uploadImage(imageFile) : imageUrl;
      const res = await submitFinderResponse(
        report.id,
        { description: values.description.trim(), additionalInfo: values.additionalInfo.trim() || undefined, imageUrl: finalImage },
        user
      );
      reset();
      setImageUrl(undefined);
      setImageFile(undefined);
      onDone(res.referenceId);
    } catch (e) {
      setError(apiErrorMessage(e, "Could not submit your response."));
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="I found this item" wide>
      <p className="mb-4 text-sm text-muted">
        Describe the item you found and how it matches the lost report. The owner will be notified and the office will
        arrange a verified handover. Your identity stays anonymous.
      </p>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {error && <FormError message={error} />}
        <Field label="Description of the found item" error={errors.description?.message} required>
          <textarea
            rows={4}
            className={cn(inputCls, "resize-y")}
            placeholder="e.g. I found a black backpack on the bench outside the library. It has a laptop sleeve and a red keychain…"
            {...register("description", { required: "Description is required", minLength: { value: 20, message: "Add a little more detail (min. 20 characters)" } })}
          />
        </Field>
        <Field label="Additional information">
          <textarea rows={2} className={cn(inputCls, "resize-y")} placeholder="Where exactly did you find it? Any other details?" {...register("additionalInfo")} />
        </Field>
        <Field label="Photograph of the found item" hint="Recommended — helps the owner confirm it's theirs.">
          <ImageUpload value={imageUrl} onChange={setImageUrl} onFile={setImageFile} />
        </Field>
        <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={isSubmitting}>
            <i className="bi bi-send" /> Submit Finder Response
          </Button>
        </div>
      </form>
    </Modal>
  );
}

/* ------------------------------ claim form ----------------------------- */

function ClaimModal({
  open,
  report,
  onClose,
  onDone,
}: {
  open: boolean;
  report: Report;
  onClose: () => void;
  onDone: (tracking: string) => void;
}) {
  const { user } = useAuth();
  const [error, setError] = useState<string>();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<{ description: string; evidence: string }>();

  const onSubmit = async (values: { description: string; evidence: string }) => {
    if (!user) return;
    setError(undefined);
    try {
      const c = await submitClaim(report.id, { description: values.description.trim(), evidence: values.evidence.trim() || undefined }, user);
      reset();
      onDone(c.trackingId);
    } catch (e) {
      setError(apiErrorMessage(e, "Could not submit your claim."));
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Claim this item">
      <p className="mb-4 text-sm text-muted">
        Explain why you believe this item is yours. The office will verify your claim before any handover happens.
      </p>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {error && <FormError message={error} />}
        <Field label="Why is this your item?" error={errors.description?.message} required>
          <textarea
            rows={3}
            className={cn(inputCls, "resize-y")}
            placeholder="Describe identifying details only you would know…"
            {...register("description", { required: "This field is required", minLength: { value: 15, message: "Add a little more detail" } })}
          />
        </Field>
        <Field label="Ownership evidence" hint="Optional — e.g. purchase receipt, serial number, photos of the item.">
          <textarea rows={2} className={cn(inputCls, "resize-y")} {...register("evidence")} />
        </Field>
        <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={isSubmitting}>
            <i className="bi bi-patch-check" /> Submit Claim
          </Button>
        </div>
      </form>
    </Modal>
  );
}

/* ------------------------------ CCTV form ------------------------------ */

function CctvModal({
  open,
  report,
  onClose,
  onDone,
}: {
  open: boolean;
  report: Report;
  onClose: () => void;
  onDone: (ref: string) => void;
}) {
  const { user } = useAuth();
  const [error, setError] = useState<string>();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<{ location: string; date: string; timeRange: string; reason: string }>({
    defaultValues: { location: report.location, date: report.date },
  });

  const onSubmit = async (values: { location: string; date: string; timeRange: string; reason: string }) => {
    if (!user) return;
    setError(undefined);
    try {
      const req = await submitCctvRequest({ reportId: report.id, ...values }, user);
      reset();
      onDone(req.referenceId);
    } catch (e) {
      setError(apiErrorMessage(e, "Could not submit your request."));
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Request CCTV review">
      <p className="mb-4 text-sm text-muted">
        Ask the office to review CCTV footage for the time your item was lost. Footage is never shared with students.
      </p>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {error && <FormError message={error} />}
        <Field label="Incident location" error={errors.location?.message} required>
          <input className={inputCls} {...register("location", { required: "Location is required" })} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Date" error={errors.date?.message} required>
            <input type="date" className={inputCls} {...register("date", { required: "Date is required" })} />
          </Field>
          <Field label="Time range" error={errors.timeRange?.message} required hint="e.g. 11:00 – 12:30">
            <input className={inputCls} placeholder="11:00 – 12:30" {...register("timeRange", { required: "Time range is required" })} />
          </Field>
        </div>
        <Field label="Reason" error={errors.reason?.message} required>
          <textarea rows={3} className={cn(inputCls, "resize-y")} placeholder="Why should the office review this footage?" {...register("reason", { required: "Reason is required", minLength: { value: 15, message: "Add a little more detail" } })} />
        </Field>
        <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={isSubmitting}>
            <i className="bi bi-camera-video" /> Submit Request
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function FormError({ message }: { message: string }) {
  return (
    <div className="flex items-start gap-2.5 rounded-md border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700" role="alert">
      <i className="bi bi-exclamation-circle-fill mt-0.5" />
      <span>{message}</span>
    </div>
  );
}
