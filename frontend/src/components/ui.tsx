import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { cn } from "../utils/cn";
import { initials, RECOVERY_FLOW, RECOVERY_STATUS_META, type RecoveryCase, type RecoveryStatus } from "../types";

/* ------------------------------ Button ------------------------------ */

type BtnVariant = "primary" | "accent" | "outline" | "ghost" | "dark";

export function Button({
  variant = "primary",
  size = "md",
  className,
  loading,
  children,
  ...rest
}: {
  variant?: BtnVariant;
  size?: "sm" | "md" | "lg";
  loading?: boolean;
} & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const styles: Record<BtnVariant, string> = {
    primary: "bg-brand text-white hover:bg-brand-dark disabled:bg-brand/50",
    accent: "bg-accent text-white hover:bg-accent-dark disabled:bg-accent/50",
    outline: "border border-line bg-surface text-ink hover:border-brand hover:text-brand-dark disabled:opacity-50",
    ghost: "text-muted hover:bg-cloud hover:text-ink disabled:opacity-50",
    dark: "bg-inverse text-white hover:bg-slate-800 disabled:opacity-50",
  };
  const sizes = {
    sm: "h-9 px-3.5 text-sm",
    md: "h-11 px-5 text-sm",
    lg: "h-12 px-6 text-base",
  };
  return (
    <button
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-md font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/50 disabled:cursor-not-allowed",
        styles[variant],
        sizes[size],
        className
      )}
      disabled={loading || rest.disabled}
      {...rest}
    >
      {loading && <i className="bi bi-arrow-repeat animate-spin" />}
      {children}
    </button>
  );
}

/* ------------------------------- Badge ------------------------------ */

export function Badge({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold",
        className
      )}
    >
      {children}
    </span>
  );
}

export function TypeBadge({ type }: { type: "LOST" | "FOUND" }) {
  return type === "LOST" ? (
    <Badge className="border-red-200 bg-accent-soft text-accent-dark">
      <i className="bi bi-search" /> LOST
    </Badge>
  ) : (
    <Badge className="border-emerald-200 bg-emerald-50 text-emerald-700">
      <i className="bi bi-box-seam" /> FOUND
    </Badge>
  );
}

export function RecoveryBadge({ status }: { status: RecoveryStatus }) {
  const meta = RECOVERY_STATUS_META[status];
  return (
    <Badge className={meta.classes}>
      <span className={cn("h-1.5 w-1.5 rounded-full", meta.dot)} />
      {meta.label}
    </Badge>
  );
}

/* ------------------------------ Avatar ------------------------------ */

export function Avatar({ name, size = "md" }: { name: string; size?: "sm" | "md" | "lg" }) {
  const sizes = { sm: "h-8 w-8 text-xs", md: "h-10 w-10 text-sm", lg: "h-14 w-14 text-lg" };
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full bg-brand-soft font-bold text-brand-dark",
        sizes[size]
      )}
      aria-hidden
    >
      {initials(name)}
    </span>
  );
}

/* --------------------------- Form fields ---------------------------- */

export function Field({
  label,
  error,
  hint,
  children,
  required,
}: {
  label: string;
  error?: string;
  hint?: string;
  children: ReactNode;
  required?: boolean;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold text-ink">
        {label}
        {required && <span className="text-accent"> *</span>}
      </span>
      {children}
      {error ? (
        <span className="mt-1.5 flex items-center gap-1 text-xs font-medium text-accent">
          <i className="bi bi-exclamation-circle" /> {error}
        </span>
      ) : hint ? (
        <span className="mt-1.5 block text-xs text-muted">{hint}</span>
      ) : null}
    </label>
  );
}

export const inputCls =
  "w-full rounded-md border border-line bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-slate-400 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20";

/* ------------------------- Overlay utilities ------------------------ */

let openOverlayCount = 0;
const escapeStack: Array<() => void> = [];

function useOverlayLayer(open: boolean, onClose: () => void) {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;

    const handler = () => onCloseRef.current();
    escapeStack.push(handler);
    openOverlayCount += 1;
    if (openOverlayCount === 1) {
      document.body.style.overflow = "hidden";
    }

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && escapeStack[escapeStack.length - 1] === handler) {
        handler();
      }
    };
    document.addEventListener("keydown", onKey);

    return () => {
      document.removeEventListener("keydown", onKey);
      const idx = escapeStack.indexOf(handler);
      if (idx !== -1) escapeStack.splice(idx, 1);
      openOverlayCount = Math.max(0, openOverlayCount - 1);
      if (openOverlayCount === 0) {
        document.body.style.overflow = "";
      }
    };
  }, [open]);
}

/* ------------------------------- Modal ------------------------------ */

export function Modal({
  open,
  onClose,
  title,
  children,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  wide?: boolean;
}) {
  useOverlayLayer(open, onClose);

  if (!open || typeof document === "undefined") return null;
  return createPortal(
    <div
      className="fixed inset-0 z-[90] overflow-y-auto overscroll-contain bg-inverse/75"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="flex min-h-full items-start justify-center p-3 sm:p-6 md:py-10"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div
          className={cn(
            "animate-rise relative my-auto flex w-full flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-xl",
            wide ? "max-w-2xl" : "max-w-lg"
          )}
        >
          <div className="flex shrink-0 items-center justify-between border-b border-line px-5 py-4">
            <h2 className="text-base font-bold text-ink">{title}</h2>
            <button
              type="button"
              onClick={onClose}
              className="rounded-md p-1.5 text-muted transition-colors hover:bg-cloud hover:text-ink"
              aria-label="Close dialog"
            >
              <i className="bi bi-x-lg" />
            </button>
          </div>
          <div className="px-5 py-5">{children}</div>
        </div>
      </div>
    </div>,
    document.body
  );
}

/* ------------------------------- Drawer ----------------------------- */

/** Full-height scrollable right-side panel with sticky header and optional footer. */
export function Drawer({
  open,
  onClose,
  title,
  subtitle,
  footer,
  children,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  footer?: ReactNode;
  children: ReactNode;
  wide?: boolean;
}) {
  useOverlayLayer(open, onClose);

  if (!open || typeof document === "undefined") return null;
  return createPortal(
    <div className="fixed inset-0 z-[80] flex justify-end" role="dialog" aria-modal="true" aria-label={title}>
      <div className="animate-fade fixed inset-0 bg-inverse/55" onClick={onClose} />
      <aside
        className={cn(
          "animate-drawer relative flex h-dvh w-full flex-col border-l border-line bg-surface shadow-2xl",
          wide ? "max-w-2xl" : "max-w-xl"
        )}
      >
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-line bg-surface px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <h2 className="truncate text-base font-bold text-ink sm:text-lg">{title}</h2>
            {subtitle && <p className="mt-0.5 truncate font-mono text-xs text-muted">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-line text-muted transition-colors hover:border-brand hover:text-ink"
            aria-label="Close panel"
          >
            <i className="bi bi-x-lg" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5 sm:px-6">{children}</div>
        {footer && (
          <div className="shrink-0 border-t border-line bg-surface px-5 py-4 sm:px-6">{footer}</div>
        )}
      </aside>
    </div>,
    document.body
  );
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "Confirm",
  danger,
  loading,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Modal open={open} onClose={onCancel} title={title}>
      <p className="text-sm leading-relaxed text-muted">{message}</p>
      <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button variant={danger ? "accent" : "primary"} loading={loading} onClick={onConfirm}>
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}

/* ---------------------------- Empty state --------------------------- */

export function EmptyState({
  icon,
  title,
  message,
  action,
}: {
  icon: string;
  title: string;
  message: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-line bg-surface px-6 py-14 text-center">
      <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-cloud text-2xl text-muted">
        <i className={`bi ${icon}`} />
      </span>
      <h3 className="text-base font-bold text-ink">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-muted">{message}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/* ------------------------------ Skeletons --------------------------- */

export function SkeletonCard() {
  return (
    <div className="overflow-hidden rounded-xl border border-line bg-surface">
      <div className="skeleton aspect-[4/3] w-full" />
      <div className="space-y-2.5 p-4">
        <div className="skeleton h-4 w-3/4 rounded" />
        <div className="skeleton h-3 w-full rounded" />
        <div className="skeleton h-3 w-1/2 rounded" />
      </div>
    </div>
  );
}

export function SkeletonRows({ count = 4 }: { count?: number }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="skeleton h-16 rounded-lg" />
      ))}
    </div>
  );
}

/* ------------------------------ Stat card --------------------------- */

export function StatCard({
  icon,
  label,
  value,
  tone = "blue",
  to,
}: {
  icon: string;
  label: string;
  value: number | string;
  tone?: "blue" | "red" | "green" | "amber" | "slate";
  to?: string;
}) {
  const tones: Record<string, string> = {
    blue: "bg-brand-soft text-brand-dark",
    red: "bg-accent-soft text-accent-dark",
    green: "bg-emerald-50 text-emerald-600",
    amber: "bg-amber-50 text-amber-600",
    slate: "bg-slate-100 text-slate-600",
  };
  const inner = (
    <>
      <span className={cn("flex h-10 w-10 items-center justify-center rounded-lg text-lg", tones[tone])}>
        <i className={`bi ${icon}`} />
      </span>
      <div className="min-w-0">
        <p className="truncate text-2xl font-extrabold tracking-tight text-ink">{value}</p>
        <p className="truncate text-xs font-medium text-muted">{label}</p>
      </div>
    </>
  );
  const cls = "flex items-center gap-3.5 rounded-xl border border-line bg-surface p-4";
  return to ? (
    <Link to={to} className={cn(cls, "transition-colors hover:border-brand/40")}>
      {inner}
    </Link>
  ) : (
    <div className={cls}>{inner}</div>
  );
}

/* ---------------------------- Image upload -------------------------- */

const ACCEPTED = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
const MAX_BYTES = 5 * 1024 * 1024;

export function ImageUpload({
  value,
  onChange,
  onFile,
  error,
}: {
  value?: string;
  onChange: (url: string | undefined) => void;
  onFile?: (file: File) => void;
  error?: string;
}) {
  const [localError, setLocalError] = useState<string>();
  const inputRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);

  const handleFile = (file: File | undefined) => {
    if (!file) return;
    if (!ACCEPTED.includes(file.type)) {
      setLocalError("Only JPG, JPEG, PNG or WebP images are allowed.");
      return;
    }
    if (file.size > MAX_BYTES) {
      setLocalError("Image must be smaller than 5 MB.");
      return;
    }
    setLocalError(undefined);
    onFile?.(file);
    const reader = new FileReader();
    reader.onload = () => onChange(reader.result as string);
    reader.readAsDataURL(file);
  };

  return (
    <div>
      {value ? (
        <div className="relative overflow-hidden rounded-lg border border-line">
          <img src={value} alt="Item preview" className="aspect-[4/3] w-full object-cover" />
          <button
            type="button"
            onClick={() => onChange(undefined)}
            className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-inverse/70 text-white hover:bg-inverse"
            aria-label="Remove image"
          >
            <i className="bi bi-trash text-sm" />
          </button>
          <span className="absolute bottom-2 left-2 rounded bg-inverse/70 px-2 py-0.5 text-xs font-medium text-white">
            Photo attached
          </span>
        </div>
      ) : (
        <div
          className="flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-cloud px-4 py-8 text-center"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            handleFile(e.dataTransfer.files?.[0]);
          }}
        >
          <i className="bi bi-cloud-arrow-up text-3xl text-brand" />
          <p className="mt-2 text-sm font-semibold text-ink">Upload a photograph of the item</p>
          <p className="mt-0.5 text-xs text-muted">JPG, PNG or WebP — up to 5 MB. Drag &amp; drop or choose below.</p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <Button type="button" size="sm" variant="outline" onClick={() => inputRef.current?.click()}>
              <i className="bi bi-image" /> Choose image
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={() => cameraRef.current?.click()}>
              <i className="bi bi-camera" /> Use camera
            </Button>
          </div>
        </div>
      )}
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/jpg,image/png,image/webp"
        className="hidden"
        onChange={(e) => handleFile(e.target.files?.[0])}
      />
      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => handleFile(e.target.files?.[0])}
      />
      {(error || localError) && (
        <p className="mt-1.5 flex items-center gap-1 text-xs font-medium text-accent">
          <i className="bi bi-exclamation-circle" /> {error || localError}
        </p>
      )}
    </div>
  );
}

/* --------------------------- Recovery timeline ---------------------- */

export function RecoveryTimeline({ recoveryCase }: { recoveryCase: RecoveryCase }) {
  const currentIdx = RECOVERY_FLOW.findIndex((s) => s.status === recoveryCase.status);
  const isTerminal = ["COLLECTED", "CANCELLED", "REJECTED"].includes(recoveryCase.status);
  const reached = (i: number) => (isTerminal ? recoveryCase.status === "COLLECTED" : i <= currentIdx);

  return (
    <ol className="relative space-y-0">
      {RECOVERY_FLOW.map((step, i) => {
        const done = reached(i);
        const isCurrent = !isTerminal && i === currentIdx;
        return (
          <li key={step.status} className="relative flex gap-4 pb-6 last:pb-0">
            {i < RECOVERY_FLOW.length - 1 && (
              <span className={cn("absolute left-[15px] top-8 h-[calc(100%-2rem)] w-0.5", done ? "bg-brand" : "bg-line")} />
            )}
            <span
              className={cn(
                "z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 text-sm",
                done ? "border-brand bg-brand text-white" : "border-line bg-surface text-slate-300",
                isCurrent && "ring-4 ring-brand/20"
              )}
            >
              {done ? <i className="bi bi-check-lg" /> : <span className="h-2 w-2 rounded-full bg-current" />}
            </span>
            <div className="min-w-0 pt-1">
              <p className={cn("text-sm font-semibold", done ? "text-ink" : "text-muted")}>{step.label}</p>
              <p className="mt-0.5 text-xs text-muted">{step.hint}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/* --------------------------- Section header ------------------------- */

export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="text-xl font-extrabold tracking-tight text-ink sm:text-2xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}
