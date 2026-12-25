import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Button, Field, ImageUpload, inputCls } from "../components/ui";
import { useAuth, useToast } from "../context/AppContext";
import { apiErrorMessage, createReport, uploadImage } from "../services/data";
import { CATEGORIES, LOCATIONS, type Report, type ReportType } from "../types";
import { cn } from "../utils/cn";

interface FormValues {
  title: string;
  category: string;
  description: string;
  location: string;
  date: string;
  time: string;
  additionalInfo: string;
}

export default function CreateReport() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [params] = useSearchParams();
  const [type, setType] = useState<ReportType>(params.get("type") === "found" ? "FOUND" : "LOST");
  const [imageUrl, setImageUrl] = useState<string | undefined>();
  const [imageFile, setImageFile] = useState<File | undefined>();
  const [created, setCreated] = useState<Report | null>(null);
  const [serverError, setServerError] = useState<string>();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>();

  if (!user) return null;

  const onSubmit = async (values: FormValues) => {
    setServerError(undefined);
    try {
      let finalImage = imageUrl;
      if (imageFile) {
        // Live mode uploads the file to the backend; demo mode stores a data URL.
        finalImage = await uploadImage(imageFile);
      }
      const report = await createReport(
        {
          type,
          title: values.title.trim(),
          category: values.category,
          description: values.description.trim(),
          location: values.location,
          date: values.date,
          time: values.time || undefined,
          imageUrl: finalImage,
          additionalInfo: values.additionalInfo.trim() || undefined,
        },
        user
      );
      setCreated(report);
      toast.push("success", "Report published", `Your ${type.toLowerCase()} report is now live on the campus feed.`);
    } catch (e) {
      setServerError(apiErrorMessage(e, "Could not publish the report. Please try again."));
    }
  };

  if (created) {
    return (
      <div className="animate-rise mx-auto max-w-lg rounded-xl border border-line bg-surface p-8 text-center">
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-3xl text-emerald-600">
          <i className="bi bi-check-circle-fill" />
        </span>
        <h1 className="mt-5 text-2xl font-extrabold tracking-tight text-ink">Report published</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          Your {created.type.toLowerCase()} report <strong className="text-ink">“{created.title}”</strong> is now visible
          on the public campus feed.
        </p>
        <div className="mt-6 rounded-lg border border-line bg-cloud p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Tracking ID</p>
          <p className="mt-1 font-mono text-xl font-bold tracking-wide text-brand-dark">{created.trackingId}</p>
          <p className="mt-1 text-xs text-muted">Keep this ID safe — you will need it when contacting the office.</p>
        </div>
        <p className="mt-3 text-xs text-muted">
          <i className="bi bi-bell mr-1 text-brand" />
          Students browsing the campus feed can now respond to this report.
        </p>
        <div className="mt-6 flex flex-col gap-2 sm:flex-row">
          <Button className="flex-1" onClick={() => navigate(`/reports/${created.id}`)}>
            <i className="bi bi-eye" /> View Report
          </Button>
          <Button variant="outline" className="flex-1" onClick={() => navigate("/app/browse")}>
            Browse Feed
          </Button>
        </div>
      </div>
    );
  }

  const isLost = type === "LOST";

  return (
    <div className="animate-rise mx-auto max-w-2xl">
      <div className="mb-6">
        <Link to="/app" className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink">
          <i className="bi bi-arrow-left" /> Back to dashboard
        </Link>
        <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-ink">
          {isLost ? "Report a lost item" : "Report a found item"}
        </h1>
        <p className="mt-1 text-sm text-muted">
          {isLost
            ? "Tell the campus what you lost. Students who find it can respond directly through FindIt."
            : "Found something on campus? Publish it so the owner can claim it through the office."}
        </p>
      </div>

      {/* Type toggle */}
      <div className="mb-6 grid grid-cols-2 gap-2 rounded-xl border border-line bg-surface p-2" role="tablist" aria-label="Report type">
        <button
          type="button"
          onClick={() => setType("LOST")}
          className={cn(
            "flex items-center justify-center gap-2 rounded-lg px-4 py-3 text-sm font-bold transition-colors",
            isLost ? "bg-accent-soft text-accent-dark ring-1 ring-accent/30" : "text-muted hover:text-ink"
          )}
        >
          <i className="bi bi-search" /> I lost an item
        </button>
        <button
          type="button"
          onClick={() => setType("FOUND")}
          className={cn(
            "flex items-center justify-center gap-2 rounded-lg px-4 py-3 text-sm font-bold transition-colors",
            !isLost ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200" : "text-muted hover:text-ink"
          )}
        >
          <i className="bi bi-box-seam" /> I found an item
        </button>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="rounded-xl border border-line bg-surface p-5 sm:p-6">
        {serverError && (
          <div className="mb-5 flex items-start gap-2.5 rounded-md border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700" role="alert">
            <i className="bi bi-exclamation-circle-fill mt-0.5" />
            <span>{serverError}</span>
          </div>
        )}

        <div className="space-y-5">
          <Field label="Item title" error={errors.title?.message} required>
            <input
              id="title"
              placeholder={isLost ? "e.g. Black backpack with laptop sleeve" : "e.g. Black wireless headphones"}
              className={inputCls}
              {...register("title", { required: "Item title is required", minLength: { value: 4, message: "Give the item a clear title (min. 4 characters)" } })}
            />
          </Field>

          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Category" error={errors.category?.message} required>
              <select id="category" className={inputCls} {...register("category", { required: "Select a category" })}>
                <option value="">Select category</option>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </Field>
            <Field label="Campus location" error={errors.location?.message} required>
              <select id="location" className={inputCls} {...register("location", { required: "Select where it happened" })}>
                <option value="">Select location</option>
                {LOCATIONS.map((l) => (
                  <option key={l} value={l}>{l}</option>
                ))}
              </select>
            </Field>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <Field label={isLost ? "Approximate date lost" : "Approximate date found"} error={errors.date?.message} required>
              <input id="date" type="date" className={inputCls} {...register("date", { required: "Date is required" })} />
            </Field>
            <Field label="Approximate time" hint="Optional — helps narrow the search.">
              <input id="time" type="time" className={inputCls} {...register("time")} />
            </Field>
          </div>

          <Field label="Description" error={errors.description?.message} required hint="Describe the item in detail — colour, brand, marks, contents. The more specific, the easier to match.">
            <textarea
              id="description"
              rows={4}
              placeholder={isLost ? "Describe your item…" : "Describe the item you found…"}
              className={cn(inputCls, "resize-y")}
              {...register("description", { required: "Description is required", minLength: { value: 20, message: "Please add a little more detail (min. 20 characters)" } })}
            />
          </Field>

          <Field label={isLost ? "Additional identifying information" : "Additional notes"} hint="Optional — anything that helps the owner recognise it (without giving away private details).">
            <textarea id="additionalInfo" rows={2} className={cn(inputCls, "resize-y")} {...register("additionalInfo")} />
          </Field>

          <Field label="Item photograph" hint="Strongly recommended — reports with photos are matched much faster.">
            <ImageUpload value={imageUrl} onChange={setImageUrl} onFile={setImageFile} />
          </Field>
        </div>

        <div className="mt-7 flex flex-col-reverse gap-2 border-t border-line pt-5 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" onClick={() => navigate("/app")}>
            Cancel
          </Button>
          <Button type="submit" variant={isLost ? "accent" : "primary"} loading={isSubmitting} size="lg">
            <i className="bi bi-send" /> Publish Report
          </Button>
        </div>
      </form>
    </div>
  );
}
