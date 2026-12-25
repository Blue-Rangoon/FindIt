import type { ReactNode } from "react";
import { useForm } from "react-hook-form";
import { Avatar, Button, Field, Modal, inputCls } from "../../components/ui";
import type { User } from "../../types";
import { cn } from "../../utils/cn";

/* Table cell classes shared by every admin table. */
export const thCls = "whitespace-nowrap px-3 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-muted";
export const tdCls = "px-3 py-3 align-middle text-sm";

export function TableShell({ children }: { children: ReactNode }) {
  return <div className="overflow-x-auto rounded-xl border border-line bg-surface">{children}</div>;
}

/** Full identity block — admin only. Shows name, email, roll number and department. */
export function IdentityCard({ label, person, fallback }: { label: string; person?: User; fallback?: string }) {
  return (
    <div className="rounded-lg border border-line bg-cloud p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-bold uppercase tracking-wider text-muted">{label}</p>
        {person && <StatusPill status={person.status} />}
      </div>
      <div className="mt-3 flex items-center gap-3">
        <Avatar name={person?.name ?? fallback ?? "?"} size="md" />
        <div className="min-w-0">
          <p className="truncate text-sm font-bold text-ink">{person?.name ?? fallback ?? "Unknown"}</p>
          <p className="truncate text-xs text-muted">{person?.anonymousId ?? "No student record"}</p>
        </div>
      </div>
      <dl className="mt-4 space-y-2 text-xs">
        <DetailRow k="Email" v={person?.email} />
        <DetailRow k="Roll no." v={person?.rollNumber} mono />
        <DetailRow k="Department" v={person?.department} />
      </dl>
    </div>
  );
}

function DetailRow({ k, v, mono }: { k: string; v?: string; mono?: boolean }) {
  return (
    <div className="flex gap-2.5">
      <dt className="w-20 shrink-0 text-muted">{k}</dt>
      <dd className={cn("min-w-0 break-words font-medium text-ink", mono && "font-mono")}>{v ?? "—"}</dd>
    </div>
  );
}

export function StatusPill({ status }: { status: User["status"] }) {
  const active = status === "ACTIVE";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-semibold",
        active ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-red-200 bg-red-50 text-red-600"
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", active ? "bg-emerald-500" : "bg-red-500")} />
      {active ? "Active" : "Suspended"}
    </span>
  );
}

/** Compact identity for table cells: name, roll number and email. */
export function PersonCell({ person, fallback }: { person?: User; fallback: string }) {
  if (!person) return <span className="text-muted">{fallback}</span>;
  return (
    <span className="block min-w-[140px]">
      <span className="block font-semibold text-ink">{person.name}</span>
      <span className="block text-xs text-muted">{person.rollNumber}</span>
      <span className="block truncate max-w-[180px] text-xs text-muted" title={person.email}>
        {person.email}
      </span>
    </span>
  );
}

export function Tabs<T extends string>({
  value,
  onChange,
  items,
}: {
  value: T;
  onChange: (v: T) => void;
  items: { value: T; label: string; count?: number }[];
}) {
  return (
    <div className="flex gap-1 overflow-x-auto border-b border-line" role="tablist">
      {items.map((it) => {
        const active = value === it.value;
        return (
          <button
            key={it.value}
            role="tab"
            aria-selected={active}
            onClick={() => onChange(it.value)}
            className={cn(
              "flex shrink-0 items-center gap-2 border-b-2 px-3 py-2.5 text-sm font-semibold transition-colors",
              active ? "border-brand text-brand-dark" : "border-transparent text-muted hover:text-ink"
            )}
          >
            {it.label}
            {it.count !== undefined && (
              <span className={cn("rounded-full px-1.5 py-0.5 text-[11px]", active ? "bg-brand-soft text-brand-dark" : "bg-cloud text-muted")}>
                {it.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function SearchInput({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <div className="relative w-full sm:max-w-sm">
      <i className="bi bi-search pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className={cn(inputCls, "pl-9")}
      />
    </div>
  );
}

/** Single-field dialog used for rejections and admin notes. */
export function ReasonModal({
  open,
  title,
  label,
  hint,
  confirmLabel,
  required,
  danger,
  onClose,
  onSubmit,
}: {
  open: boolean;
  title: string;
  label: string;
  hint?: string;
  confirmLabel: string;
  required?: boolean;
  danger?: boolean;
  onClose: () => void;
  onSubmit: (text: string) => Promise<void> | void;
}) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<{ text: string }>({ defaultValues: { text: "" } });

  const close = () => {
    reset({ text: "" });
    onClose();
  };

  return (
    <Modal open={open} onClose={close} title={title}>
      <form
        onSubmit={handleSubmit(async (v) => {
          await onSubmit(v.text.trim());
          reset({ text: "" });
        })}
        noValidate
        className="space-y-4"
      >
        <Field label={label} hint={hint} error={errors.text?.message} required={required}>
          <textarea
            rows={3}
            className={cn(inputCls, "resize-y")}
            {...register("text", {
              required: required ? `${label} is required` : false,
              minLength: required ? { value: 5, message: "Please add a little more detail" } : undefined,
            })}
          />
        </Field>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" onClick={close}>
            Cancel
          </Button>
          <Button type="submit" variant={danger ? "accent" : "primary"} loading={isSubmitting}>
            {confirmLabel}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export function PageNote({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-start gap-2 rounded-lg border border-line bg-cloud px-3.5 py-3 text-xs leading-relaxed text-muted">
      <i className="bi bi-shield-lock-fill mt-0.5 text-brand" />
      <span>{children}</span>
    </p>
  );
}
