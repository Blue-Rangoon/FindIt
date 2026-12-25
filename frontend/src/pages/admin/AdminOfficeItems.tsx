import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { Badge, Button, EmptyState, Field, ImageUpload, PageHeader, SkeletonRows, inputCls } from "../../components/ui";
import { useAuth, useToast } from "../../context/AppContext";
import { apiErrorMessage, createOfficeItem, fetchAdminReports, uploadImage, type AdminReportRow } from "../../services/data";
import { CATEGORIES, LOCATIONS, REPORT_STATUS_META, formatDate } from "../../types";
import { cn } from "../../utils/cn";
import { PageNote, TableShell, tdCls, thCls } from "./adminShared";

interface OfficeForm {
  title: string;
  category: string;
  description: string;
  location: string;
  date: string;
  additionalInfo: string;
}

export default function AdminOfficeItems() {
  const { user } = useAuth();
  const { push } = useToast();
  const [items, setItems] = useState<AdminReportRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [imageUrl, setImageUrl] = useState<string>();
  const [imageFile, setImageFile] = useState<File>();
  const [error, setError] = useState<string>();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<OfficeForm>();

  const load = async () => {
    const all = await fetchAdminReports();
    setItems(all.filter((r) => r.origin === "OFFICE"));
    setLoading(false);
  };

  useEffect(() => {
    load().catch((e) => {
      push("error", "Could not load office items", apiErrorMessage(e));
      setLoading(false);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [push]);

  const onSubmit = async (v: OfficeForm) => {
    if (!user) return;
    setError(undefined);
    try {
      const finalImage = imageFile ? await uploadImage(imageFile) : imageUrl;
      const report = await createOfficeItem(
        {
          type: "FOUND",
          title: v.title.trim(),
          category: v.category,
          description: v.description.trim(),
          location: v.location,
          date: v.date,
          imageUrl: finalImage,
          additionalInfo: v.additionalInfo.trim() || undefined,
        },
        user
      );
      push("success", "Office item published", `${report.trackingId} is now in the public FOUND feed.`);
      reset();
      setImageUrl(undefined);
      setImageFile(undefined);
      await load();
    } catch (e) {
      setError(apiErrorMessage(e, "Could not register the item."));
    }
  };

  return (
    <div className="animate-rise">
      <PageHeader title="Office-found items" subtitle="Register items physically handed to the office. They are published as FOUND reports with office origin." />

      <div className="grid gap-6 lg:grid-cols-5">
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="rounded-xl border border-line bg-surface p-5 sm:p-6 lg:col-span-2">
          <h2 className="text-base font-bold text-ink">Register an item</h2>
          {error && (
            <div className="mt-4 flex items-start gap-2.5 rounded-md border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700" role="alert">
              <i className="bi bi-exclamation-circle-fill mt-0.5" />
              <span>{error}</span>
            </div>
          )}
          <div className="mt-4 space-y-4">
            <Field label="Item title" error={errors.title?.message} required>
              <input className={inputCls} placeholder="e.g. Blue backpack with leather straps" {...register("title", { required: "Item title is required", minLength: { value: 4, message: "Give the item a clear title" } })} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Category" error={errors.category?.message} required>
                <select className={inputCls} {...register("category", { required: "Select a category" })}>
                  <option value="">Select</option>
                  {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </Field>
              <Field label="Discovery location" error={errors.location?.message} required>
                <select className={inputCls} {...register("location", { required: "Select a location" })}>
                  <option value="">Select</option>
                  {LOCATIONS.map((l) => <option key={l} value={l}>{l}</option>)}
                </select>
              </Field>
            </div>
            <Field label="Date received" error={errors.date?.message} required>
              <input type="date" className={inputCls} {...register("date", { required: "Date is required" })} />
            </Field>
            <Field label="Description" error={errors.description?.message} required>
              <textarea rows={3} className={cn(inputCls, "resize-y")} {...register("description", { required: "Description is required", minLength: { value: 15, message: "Add a little more detail" } })} />
            </Field>
            <Field label="Additional notes" hint="Internal identifying details the owner should mention.">
              <textarea rows={2} className={cn(inputCls, "resize-y")} {...register("additionalInfo")} />
            </Field>
            <Field label="Photograph">
              <ImageUpload value={imageUrl} onChange={setImageUrl} onFile={setImageFile} />
            </Field>
          </div>
          <Button type="submit" className="mt-5 w-full" loading={isSubmitting}>
            <i className="bi bi-plus-circle" /> Register &amp; publish
          </Button>
        </form>

        <section className="min-w-0 lg:col-span-3">
          <h2 className="mb-3 text-base font-bold text-ink">Registered office items ({items.length})</h2>
          {loading ? (
            <SkeletonRows count={3} />
          ) : items.length === 0 ? (
            <EmptyState icon="bi-building" title="No office items yet" message="Items registered here appear in the FOUND feed and in this list." />
          ) : (
            <TableShell>
              <table className="w-full min-w-[560px]">
                <thead className="border-b border-line">
                  <tr>
                    <th className={thCls}>Item</th>
                    <th className={thCls}>Location</th>
                    <th className={thCls}>Date</th>
                    <th className={thCls}>Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {items.map((r) => (
                    <tr key={r.id}>
                      <td className={tdCls}>
                        <div className="flex items-center gap-3">
                          {r.imageUrl ? <img src={r.imageUrl} alt="" className="h-10 w-10 rounded-md border border-line object-cover" /> : <span className="flex h-10 w-10 items-center justify-center rounded-md border border-line bg-cloud text-muted"><i className="bi bi-box-seam" /></span>}
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-ink">{r.title}</p>
                            <p className="font-mono text-xs text-muted">{r.trackingId}</p>
                          </div>
                        </div>
                      </td>
                      <td className={`${tdCls} text-muted`}>{r.location}</td>
                      <td className={`${tdCls} whitespace-nowrap text-muted`}>{formatDate(r.date)}</td>
                      <td className={tdCls}>
                        <Badge className={REPORT_STATUS_META[r.status].classes}>{REPORT_STATUS_META[r.status].label}</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableShell>
          )}
          <div className="mt-6">
            <PageNote>Office-registered items are published under the Lost &amp; Found Office. No staff login is needed to register them.</PageNote>
          </div>
        </section>
      </div>
    </div>
  );
}
