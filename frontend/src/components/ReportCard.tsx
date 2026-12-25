import { Link } from "react-router-dom";
import { CATEGORIES, LOCATIONS, REPORT_STATUS_META, formatDate, timeAgo, type Report } from "../types";
import { Badge, TypeBadge, inputCls } from "./ui";
import { cn } from "../utils/cn";

export function ReportCard({ report }: { report: Report }) {
  const status = REPORT_STATUS_META[report.status];
  return (
    <article className="group flex flex-col overflow-hidden rounded-xl border border-line bg-surface transition-colors hover:border-brand/40">
      <Link to={`/reports/${report.id}`} className="relative block aspect-[4/3] overflow-hidden bg-cloud" aria-label={`View ${report.title}`}>
        {report.imageUrl ? (
          <img
            src={report.imageUrl}
            alt={report.title}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <span className="flex h-full w-full items-center justify-center text-5xl text-slate-300">
            <i className="bi bi-box-seam" />
          </span>
        )}
        <span className="absolute left-3 top-3">
          <TypeBadge type={report.type} />
        </span>
        {report.origin === "OFFICE" && (
          <span className="absolute right-3 top-3">
            <Badge className="border-slate-200 bg-surface/90 text-slate-600">
              <i className="bi bi-building" /> Office
            </Badge>
          </span>
        )}
      </Link>
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <Link to={`/reports/${report.id}`} className="line-clamp-1 text-base font-bold text-ink hover:text-brand-dark">
            {report.title}
          </Link>
          <Badge className={cn("shrink-0", status.classes)}>{status.label}</Badge>
        </div>
        <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-muted">{report.description}</p>
        <dl className="mt-3 space-y-1.5 text-xs text-muted">
          <div className="flex items-center gap-1.5">
            <i className="bi bi-geo-alt text-brand" />
            <span>{report.location}</span>
            <span className="text-slate-300">•</span>
            <span>{report.category}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <i className="bi bi-clock" />
            <span>{formatDate(report.date)}</span>
            <span className="text-slate-300">•</span>
            <span>{timeAgo(report.createdAt)}</span>
          </div>
        </dl>
        <div className="mt-4 flex items-center justify-between border-t border-line pt-3">
          <span className="text-xs font-medium text-muted">
            <i className="bi bi-person-badge mr-1" />
            {report.reporterAnonymousId}
          </span>
          <Link
            to={`/reports/${report.id}`}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-dark hover:text-brand"
          >
            View Details <i className="bi bi-arrow-right" />
          </Link>
        </div>
      </div>
    </article>
  );
}

export interface FilterState {
  search: string;
  type: "ALL" | "LOST" | "FOUND";
  category: string;
  location: string;
  sort: "newest" | "oldest";
}

export const EMPTY_FILTERS: FilterState = { search: "", type: "ALL", category: "", location: "", sort: "newest" };

export function ReportFilters({
  filters,
  onChange,
  compact,
}: {
  filters: FilterState;
  onChange: (f: FilterState) => void;
  compact?: boolean;
}) {
  const set = (patch: Partial<FilterState>) => onChange({ ...filters, ...patch });
  const active = filters.search || filters.category || filters.location || filters.type !== "ALL";

  return (
    <div className="rounded-xl border border-line bg-surface p-4">
      <div className={cn("grid gap-3", compact ? "md:grid-cols-2 xl:grid-cols-4" : "md:grid-cols-2 xl:grid-cols-5")}>
        <div className="relative md:col-span-2 xl:col-span-1">
          <i className="bi bi-search pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input
            value={filters.search}
            onChange={(e) => set({ search: e.target.value })}
            placeholder="Search items, locations, tracking ID…"
            className={cn(inputCls, "pl-9")}
            aria-label="Search reports"
          />
        </div>
        <div className="flex rounded-md border border-line p-1" role="tablist" aria-label="Report type filter">
          {(["ALL", "LOST", "FOUND"] as const).map((t) => (
            <button
              key={t}
              onClick={() => set({ type: t })}
              className={cn(
                "flex-1 rounded px-2 py-1.5 text-xs font-semibold transition-colors",
                filters.type === t ? "bg-brand text-white" : "text-muted hover:text-ink"
              )}
            >
              {t === "ALL" ? "All" : t}
            </button>
          ))}
        </div>
        <select value={filters.category} onChange={(e) => set({ category: e.target.value })} className={inputCls} aria-label="Category filter">
          <option value="">All categories</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        <select value={filters.location} onChange={(e) => set({ location: e.target.value })} className={inputCls} aria-label="Location filter">
          <option value="">All locations</option>
          {LOCATIONS.map((l) => (
            <option key={l} value={l}>{l}</option>
          ))}
        </select>
        <select value={filters.sort} onChange={(e) => set({ sort: e.target.value as FilterState["sort"] })} className={inputCls} aria-label="Sort reports">
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
        </select>
      </div>
      {active && (
        <button onClick={() => onChange(EMPTY_FILTERS)} className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-brand-dark hover:underline">
          <i className="bi bi-x-circle" /> Clear all filters
        </button>
      )}
    </div>
  );
}
