import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Footer, Navbar } from "../components/layout";
import { ReportCard } from "../components/ReportCard";
import { SkeletonCard } from "../components/ui";
import { useAuth } from "../context/AppContext";
import { fetchPlatformStats, fetchReports } from "../services/data";
import type { PlatformStats } from "../api/client";
import type { Report } from "../types";

const HERO_IMAGES = [
  "https://images.pexels.com/photos/3731256/pexels-photo-3731256.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940",
  "https://images.pexels.com/photos/7772548/pexels-photo-7772548.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940",
  "https://images.pexels.com/photos/9544546/pexels-photo-9544546.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940",
];

const STEPS = [
  { icon: "bi-pencil-square", title: "Report an Item", text: "Lost something — or found something? Publish a report in under a minute with a photo and location." },
  { icon: "bi-search", title: "Discover a Match", text: "Browse the campus feed. Students can respond to lost reports or claim found items through FindIt." },
  { icon: "bi-shield-check", title: "Connect Through FindIt", text: "Identities stay private. The office coordinates a verified, secure handover between both students." },
  { icon: "bi-box-arrow-in-down", title: "Collect Your Belonging", text: "Bring your university ID to the Lost & Found office and get your item back — tracked every step." },
];

const BENEFITS = [
  { icon: "bi-mortarboard", title: "University-exclusive", text: "Only verified students with a university email can join. No outsiders, no noise." },
  { icon: "bi-eye-slash", title: "Privacy-focused identities", text: "Students see only anonymous IDs. Real names, emails and roll numbers stay hidden." },
  { icon: "bi-collection", title: "Centralized reporting", text: "One feed for every lost and found item across campus — searchable and filterable." },
  { icon: "bi-patch-check", title: "Admin-verified handovers", text: "Every physical handover is verified by the office with ID checks and a full audit trail." },
  { icon: "bi-diagram-3", title: "Organized recovery tracking", text: "Follow each case from finder response to collection with a clear status timeline." },
  { icon: "bi-bell", title: "Smart notifications", text: "Get notified the moment someone responds, the office receives your item, or it's ready." },
];

function HeroVisual() {
  return (
    <div className="relative mx-auto w-full max-w-md lg:max-w-none" aria-hidden>
      <div className="absolute -left-4 top-6 z-10 w-44 rotate-[-4deg] rounded-xl border border-line bg-surface p-3 shadow-lg shadow-slate-900/5 sm:w-52">
        <img src={HERO_IMAGES[0]} alt="" className="aspect-[4/3] w-full rounded-lg object-cover" />
        <div className="mt-2.5 flex items-center justify-between">
          <p className="text-xs font-bold text-ink">Black backpack</p>
          <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[10px] font-bold text-accent-dark">LOST</span>
        </div>
        <p className="mt-1 flex items-center gap-1 text-[11px] text-muted"><i className="bi bi-geo-alt text-brand" /> Main Library</p>
      </div>
      <div className="absolute -right-2 top-40 z-10 w-40 rotate-[3deg] rounded-xl border border-line bg-surface p-3 shadow-lg shadow-slate-900/5 sm:w-48">
        <img src={HERO_IMAGES[1]} alt="" className="aspect-[4/3] w-full rounded-lg object-cover" />
        <div className="mt-2.5 flex items-center justify-between">
          <p className="text-xs font-bold text-ink">Wireless headphones</p>
          <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">FOUND</span>
        </div>
        <p className="mt-1 flex items-center gap-1 text-[11px] text-muted"><i className="bi bi-geo-alt text-brand" /> Cafeteria</p>
      </div>
      <div className="relative z-0 mx-auto mt-24 w-56 rotate-[-1deg] rounded-xl border border-line bg-surface p-3 shadow-xl shadow-slate-900/10 sm:mt-28 sm:w-64">
        <img src={HERO_IMAGES[2]} alt="" className="aspect-[4/3] w-full rounded-lg object-cover" />
        <div className="mt-2.5 flex items-center justify-between">
          <p className="text-xs font-bold text-ink">Water bottle</p>
          <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">REUNITED</span>
        </div>
        <div className="mt-2 flex items-center gap-1.5 rounded-md bg-emerald-50 px-2 py-1.5 text-[11px] font-semibold text-emerald-700">
          <i className="bi bi-check-circle-fill" /> Collected at the office
        </div>
      </div>
      <div className="absolute -bottom-2 left-6 z-10 flex items-center gap-2 rounded-lg border border-line bg-surface px-3 py-2 shadow-md shadow-slate-900/5">
        <i className="bi bi-bell-fill text-brand" />
        <p className="text-[11px] font-semibold text-ink">Finder response received</p>
      </div>
    </div>
  );
}

export default function Landing() {
  const { user } = useAuth();
  const [stats, setStats] = useState<PlatformStats | null>(null);
  const [recent, setRecent] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let live = true;
    Promise.all([fetchPlatformStats(), fetchReports({ sort: "newest" })])
      .then(([s, reports]) => {
        if (!live) return;
        setStats(s);
        setRecent(reports.slice(0, 6));
        setLoading(false);
      })
      .catch(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, []);

  const statItems = [
    { icon: "bi-flag", label: "Items reported", value: stats?.totalReports ?? "—" },
    { icon: "bi-heart", label: "Items reunited", value: stats?.reunited ?? "—" },
    { icon: "bi-hourglass-split", label: "Active reports", value: stats?.activeReports ?? "—" },
    { icon: "bi-mortarboard", label: "Verified students", value: stats?.verifiedStudents ?? "—" },
  ];

  return (
    <div className="min-h-screen bg-cloud">
      <Navbar />

      {/* ------------------------------- HERO ------------------------------- */}
      <section className="border-b border-line bg-surface">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-14 sm:px-6 lg:grid-cols-2 lg:py-20">
          <div className="animate-rise">
            <span className="inline-flex items-center gap-2 rounded-full border border-brand/30 bg-brand-soft px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-brand-dark">
              <i className="bi bi-mortarboard" /> University Lost &amp; Found Platform
            </span>
            <h1 className="mt-5 text-4xl font-extrabold leading-[1.1] tracking-tight text-ink sm:text-5xl">
              Lost something on campus?
              <span className="mt-1 block text-brand">Let&apos;s bring it back to you.</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-muted sm:text-lg">
              FindIt connects students who have lost belongings with those who have found them. Report missing items,
              discover found belongings, and reunite with what matters — verified by your university office.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                to={user ? "/app/report/new?type=lost" : "/register"}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-md bg-brand px-6 text-base font-semibold text-white hover:bg-brand-dark"
              >
                <i className="bi bi-search" /> Report a Lost Item
              </Link>
              <Link
                to={user ? "/app/browse" : "/#recent"}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-md border border-line bg-surface px-6 text-base font-semibold text-ink hover:border-brand hover:text-brand-dark"
              >
                <i className="bi bi-box-seam" /> Browse Found Items
              </Link>
            </div>
            <p className="mt-5 flex items-center gap-2 text-xs text-muted">
              <i className="bi bi-shield-check text-brand" />
              University email required · Identities stay anonymous · Office-verified handovers
            </p>
          </div>
          <div className="animate-rise pb-10 pt-4 lg:pb-0">
            <HeroVisual />
          </div>
        </div>
      </section>

      {/* ------------------------------ STATS ------------------------------- */}
      <section className="border-b border-line bg-surface" aria-label="Platform statistics">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
          <div className="grid grid-cols-2 gap-6 lg:grid-cols-4">
            {statItems.map((s) => (
              <div key={s.label} className="text-center">
                <p className="text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">{s.value}</p>
                <p className="mt-1 flex items-center justify-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted">
                  <i className={`bi ${s.icon} text-brand`} /> {s.label}
                </p>
              </div>
            ))}
          </div>
          <p className="mt-6 text-center text-xs text-muted">
            <i className="bi bi-shield-check mr-1 text-brand" />
            Figures are maintained by the Lost &amp; Found office and updated in real time.
          </p>
        </div>
      </section>

      {/* --------------------------- HOW IT WORKS --------------------------- */}
      <section id="how-it-works" className="scroll-mt-20">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:py-20">
          <div className="mx-auto max-w-2xl text-center">
            <span className="text-xs font-bold uppercase tracking-widest text-brand">How It Works</span>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-ink">From lost to found in four steps</h2>
            <p className="mt-3 text-muted">A simple, secure process designed around your campus — no phone numbers exchanged, no meetups in parking lots.</p>
          </div>
          <ol className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((step, i) => (
              <li key={step.title} className="relative rounded-xl border border-line bg-surface p-6">
                <span className="absolute right-5 top-4 text-4xl font-extrabold text-line">0{i + 1}</span>
                <span className="flex h-12 w-12 items-center justify-center rounded-lg bg-brand-soft text-xl text-brand-dark">
                  <i className={`bi ${step.icon}`} />
                </span>
                <h3 className="mt-4 text-base font-bold text-ink">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{step.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* --------------------------- RECENT REPORTS -------------------------- */}
      <section id="recent" className="scroll-mt-20 border-y border-line bg-surface">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:py-20">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="text-xs font-bold uppercase tracking-widest text-brand">Campus Feed</span>
              <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-ink">Recently reported items</h2>
              <p className="mt-2 max-w-xl text-muted">The latest lost and found reports from students across campus.</p>
            </div>
            <Link
              to={user ? "/app/browse" : "/login"}
              className="inline-flex items-center gap-2 rounded-md border border-line px-4 py-2.5 text-sm font-semibold text-ink hover:border-brand hover:text-brand-dark"
            >
              View all reports <i className="bi bi-arrow-right" />
            </Link>
          </div>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {loading
              ? Array.from({ length: 6 }).map((_, i) => <SkeletonCard key={i} />)
              : recent.map((r) => <ReportCard key={r.id} report={r} />)}
          </div>
          {!loading && recent.length === 0 && (
            <p className="mt-10 text-center text-sm text-muted">No reports yet. Be the first to report an item.</p>
          )}
        </div>
      </section>

      {/* ----------------------------- WHY FINDIT ---------------------------- */}
      <section id="about" className="scroll-mt-20">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:py-20">
          <div className="mx-auto max-w-2xl text-center">
            <span className="text-xs font-bold uppercase tracking-widest text-brand">Why FindIt</span>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-ink">Built for campus life</h2>
            <p className="mt-3 text-muted">Every detail — from anonymous identities to office-verified handovers — is designed to make reunions safe and simple.</p>
          </div>
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {BENEFITS.map((b) => (
              <div key={b.title} className="rounded-xl border border-line bg-surface p-6">
                <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-brand-soft text-lg text-brand-dark">
                  <i className={`bi ${b.icon}`} />
                </span>
                <h3 className="mt-4 text-base font-bold text-ink">{b.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">{b.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* -------------------------------- CTA -------------------------------- */}
      <section className="border-t border-line bg-inverse">
        <div className="mx-auto max-w-7xl px-4 py-16 text-center sm:px-6">
          <h2 className="mx-auto max-w-2xl text-3xl font-extrabold tracking-tight text-white">
            Your lost item might already be here.
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-white/70">
            Join hundreds of students using FindIt to get their belongings back — safely and anonymously.
          </p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Link to={user ? "/app/browse" : "/register"} className="inline-flex h-12 items-center justify-center gap-2 rounded-md bg-brand px-6 text-base font-semibold text-white hover:bg-brand-dark">
              <i className="bi bi-compass" /> Explore Reports
            </Link>
            <Link to={user ? "/app/report/new?type=lost" : "/register"} className="inline-flex h-12 items-center justify-center gap-2 rounded-md border border-white/25 px-6 text-base font-semibold text-white hover:bg-surface/10">
              <i className="bi bi-plus-circle" /> Report an Item
            </Link>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
