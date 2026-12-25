import { useEffect, useState, type ReactNode } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth, useToast } from "../context/AppContext";
import { fetchNotifications } from "../services/data";
import { cn } from "../utils/cn";
import { Avatar } from "./ui";

/* ------------------------------- Logo ------------------------------- */

export function Logo({ light }: { light?: boolean }) {
  return (
    <Link to="/" className="flex items-center gap-2.5" aria-label="FindIt home">
      <img src="/favicon.png" alt="" className="h-10 w-10 shrink-0 object-contain" />
      <span className="leading-tight">
        <span className={cn("block text-lg font-extrabold tracking-tight", light ? "text-white" : "text-ink")}>
          FindIt
        </span>
        <span className={cn("block text-[10px] font-semibold uppercase tracking-widest", light ? "text-white/60" : "text-muted")}>
          Lost &amp; Found
        </span>
      </span>
    </Link>
  );
}

/* --------------------------- Demo indicator ------------------------- */

export function ThemeToggle({ className }: { className?: string }) {
  const { theme, toggleTheme } = useAuth();
  const dark = theme === "dark";
  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}
      title={dark ? "Switch to light theme" : "Switch to dark theme"}
      className={cn(
        "flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-line text-ink transition-colors hover:border-brand hover:text-brand-dark focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/50",
        className
      )}
    >
      <i className={`bi ${dark ? "bi-sun" : "bi-moon-stars"} text-lg`} />
    </button>
  );
}

/* The demo banner has been removed from the public interface. */

/* ------------------------------ Navbar ------------------------------ */

const NAV = [
  { section: "", label: "Home" },
  { section: "how-it-works", label: "How It Works" },
  { section: "recent", label: "Browse Reports" },
  { section: "about", label: "About" },
];

/** Smooth-scroll to a landing-page section without a full page reload. */
export function scrollToSection(section: string, navigate: (to: string) => void, pathname: string) {
  const go = () => {
    if (!section) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    document.getElementById(section)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  if (pathname === "/") go();
  else {
    navigate("/");
    window.setTimeout(go, 150);
  }
}

export function Navbar() {
  const [open, setOpen] = useState(false);
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => setOpen(false), [location.pathname]);

  const onNav = (e: React.MouseEvent, section: string) => {
    e.preventDefault();
    setOpen(false);
    scrollToSection(section, navigate, location.pathname);
  };

  return (
    <header className="sticky top-0 z-50 border-b border-line bg-surface/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:px-6">
        <Logo />
        <nav className="ml-6 hidden items-center gap-1 lg:flex" aria-label="Primary">
          {NAV.map((item) => (
            <a
              key={item.label}
              href={`/#${item.section}`}
              onClick={(e) => onNav(e, item.section)}
              className="rounded-md px-3 py-2 text-sm font-medium text-muted transition-colors hover:bg-cloud hover:text-ink"
            >
              {item.label}
            </a>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <ThemeToggle />
          {user ? (
            <Link
              to={user.role === "ADMIN" ? "/admin" : "/app"}
              className="hidden items-center gap-2 rounded-md border border-line px-3 py-2 text-sm font-semibold text-ink hover:border-brand sm:flex"
            >
              <Avatar name={user.name} size="sm" />
              <span className="max-w-[120px] truncate">{user.name.split(" ")[0]}</span>
              <i className="bi bi-chevron-right text-xs text-muted" />
            </Link>
          ) : (
            <>
              <Link to="/login" className="hidden rounded-md px-3 py-2 text-sm font-semibold text-ink hover:text-brand-dark sm:block">
                Log In
              </Link>
              <Link
                to="/register"
                className="hidden rounded-md bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-dark sm:block"
              >
                Create Account
              </Link>
            </>
          )}
          <button
            className="rounded-md p-2 text-ink hover:bg-cloud lg:hidden"
            onClick={() => setOpen((o) => !o)}
            aria-label="Toggle menu"
            aria-expanded={open}
          >
            <i className={`bi ${open ? "bi-x-lg" : "bi-list"} text-xl`} />
          </button>
        </div>
      </div>
      {open && (
        <nav className="border-t border-line bg-surface px-4 py-3 lg:hidden" aria-label="Mobile">
          <div className="flex flex-col gap-1">
            {NAV.map((item) => (
              <a key={item.label} href={`/#${item.section}`} onClick={(e) => onNav(e, item.section)} className="rounded-md px-3 py-2.5 text-sm font-medium text-ink hover:bg-cloud">
                {item.label}
              </a>
            ))}
            <div className="mt-2 flex items-center gap-2 border-t border-line pt-3">
              <ThemeToggle className="h-11 w-11" />
              {user ? (
                <Link to={user.role === "ADMIN" ? "/admin" : "/app"} className="flex-1 rounded-md bg-brand px-4 py-2.5 text-center text-sm font-semibold text-white">
                  Open Dashboard
                </Link>
              ) : (
                <>
                  <Link to="/login" className="flex-1 rounded-md border border-line px-4 py-2.5 text-center text-sm font-semibold text-ink">
                    Log In
                  </Link>
                  <Link to="/register" className="flex-1 rounded-md bg-brand px-4 py-2.5 text-center text-sm font-semibold text-white">
                    Create Account
                  </Link>
                </>
              )}
            </div>
          </div>
        </nav>
      )}
    </header>
  );
}

/* ------------------------------- Footer ----------------------------- */

export function Footer() {
  const year = new Date().getFullYear();
  const navigate = useNavigate();
  const location = useLocation();
  const go = (e: React.MouseEvent, section: string) => {
    e.preventDefault();
    scrollToSection(section, navigate, location.pathname);
  };
  const socials = [
    { icon: "bi-github", label: "GitHub", href: "https://github.com/Blue-Rangoon/FindIt" },
    { icon: "bi-linkedin", label: "LinkedIn", href: "https://linkedin.com" },
    // { icon: "bi-instagram", label: "Instagram", href: "https://instagram.com" },
    // { icon: "bi-facebook", label: "Facebook", href: "https://facebook.com" },
    // { icon: "bi-twitter-x", label: "X (Twitter)", href: "https://x.com" },
  ];
  return (
    <footer className="border-t border-line bg-surface">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-2 lg:grid-cols-4">
        <div>
          <Logo />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-muted">
            FindIt is the university-exclusive lost &amp; found platform that connects students who have lost belongings
            with those who have found them.
          </p>
          <div className="mt-5 flex gap-2">
            {socials.map((s) => (
              <a
                key={s.label}
                href={s.href}
                target="_blank"
                rel="noreferrer"
                aria-label={s.label}
                className="flex h-9 w-9 items-center justify-center rounded-md border border-line text-muted transition-colors hover:border-brand hover:text-brand"
              >
                <i className={`bi ${s.icon}`} />
              </a>
            ))}
          </div>
        </div>
        <nav aria-label="Product">
          <h3 className="text-sm font-bold text-ink">Product</h3>
          <ul className="mt-3 space-y-2 text-sm text-muted">
            <li><a className="hover:text-brand-dark" href="/#how-it-works" onClick={(e) => go(e, "how-it-works")}>How It Works</a></li>
            <li><a className="hover:text-brand-dark" href="/#recent" onClick={(e) => go(e, "recent")}>Browse Reports</a></li>
            <li><a className="hover:text-brand-dark" href="/#about" onClick={(e) => go(e, "about")}>About FindIt</a></li>
            <li><Link className="hover:text-brand-dark" to="/login">Student Login</Link></li>
          </ul>
        </nav>
        <nav aria-label="Support">
          <h3 className="text-sm font-bold text-ink">Support</h3>
          <ul className="mt-3 space-y-2 text-sm text-muted">
            <li><a className="hover:text-brand-dark" href="mailto:lostfound@university.edu">Contact the Office</a></li>
            <li><a className="hover:text-brand-dark" href="/#how-it-works" onClick={(e) => go(e, "how-it-works")}>Recovery Process</a></li>
            <li><a className="hover:text-brand-dark" href="/#recent" onClick={(e) => go(e, "recent")}>Campus Feed</a></li>
          </ul>
        </nav>
        <nav aria-label="Legal">
          <h3 className="text-sm font-bold text-ink">Legal</h3>
          <ul className="mt-3 space-y-2 text-sm text-muted">
            <li><a className="hover:text-brand-dark" href="/#about">Privacy Policy</a></li>
            <li><a className="hover:text-brand-dark" href="/#about">Terms of Service</a></li>
          </ul>
        </nav>
      </div>
      <div className="border-t border-line">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-4 text-xs text-muted sm:px-6">
          <span>© {year} FindIt. All rights reserved.</span>
          <span className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <span>Built as a university software engineering project.</span>
            <Link to="/admin/login" className="inline-flex items-center gap-1.5 font-semibold text-ink hover:text-brand-dark">
              <i className="bi bi-shield-lock" /> Admin Portal
            </Link>
          </span>
        </div>
      </div>
    </footer>
  );
}

/* --------------------------- Dashboard shell ------------------------ */

export interface ShellItem {
  to: string;
  label: string;
  icon: string;
  end?: boolean;
  badge?: number;
}

export function DashboardShell({
  items,
  baseLabel,
  children,
}: {
  items: ShellItem[];
  baseLabel: string;
  children?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    if (!user) return;
    let live = true;
    fetchNotifications(user.id)
      .then((list) => live && setUnread(list.filter((n) => !n.read).length))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [user]);

  const onLogout = async () => {
    await logout();
    toast.push("info", "Logged out", "You have been signed out securely.");
    navigate(user?.role === "ADMIN" ? "/admin/login" : "/");
  };

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center justify-between border-b border-line px-5">
        <Logo />
        <button className="rounded-md p-1.5 text-muted hover:bg-cloud lg:hidden" onClick={() => setOpen(false)} aria-label="Close menu">
          <i className="bi bi-x-lg" />
        </button>
      </div>
      <nav className="flex-1 overflow-y-auto px-3 py-4" aria-label={baseLabel}>
        <ul className="space-y-1">
          {items.map((item) => (
            <li key={item.to}>
              <NavLink
                to={item.to}
                end={item.end}
                onClick={() => setOpen(false)}
                className={({ isActive }) =>
                  cn(
                    "flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors",
                    isActive ? "bg-brand-soft text-brand-dark" : "text-muted hover:bg-cloud hover:text-ink"
                  )
                }
              >
                <i className={`bi ${item.icon} w-5 text-center`} />
                <span className="flex-1">{item.label}</span>
                {item.badge ? (
                  <span className="rounded-full bg-accent px-2 py-0.5 text-[11px] font-bold text-white">{item.badge}</span>
                ) : null}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <div className="border-t border-line p-3">
        <div className="mb-2 flex items-center gap-3 rounded-md px-2 py-1.5">
          <Avatar name={user?.name ?? "?"} size="sm" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-ink">{user?.name}</p>
            <p className="truncate text-xs text-muted">{user?.anonymousId}</p>
          </div>
        </div>
        <button
          onClick={onLogout}
          className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium text-muted hover:bg-accent-soft hover:text-accent-dark"
        >
          <i className="bi bi-box-arrow-right w-5 text-center" />
          Log out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-cloud">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 border-r border-line bg-surface lg:block">{sidebar}</aside>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="animate-fade absolute inset-0 bg-inverse/50" onClick={() => setOpen(false)} />
          <aside className="animate-rise absolute inset-y-0 left-0 w-72 max-w-[85vw] bg-surface shadow-xl">{sidebar}</aside>
        </div>
      )}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-line bg-surface/95 px-4 backdrop-blur sm:px-6">
          <button className="rounded-md p-2 text-ink hover:bg-cloud lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu">
            <i className="bi bi-list text-xl" />
          </button>
          <span className="text-sm font-semibold text-ink">{baseLabel}</span>
          <div className="ml-auto flex items-center gap-2">
            <ThemeToggle />
            <Link
              to={user?.role === "ADMIN" ? "/admin/notifications" : "/app/notifications"}
              className="relative rounded-md p-2 text-muted hover:bg-cloud hover:text-ink"
              aria-label="Notifications"
            >
              <i className="bi bi-bell text-lg" />
              {unread > 0 && (
                <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-bold text-white">
                  {unread}
                </span>
              )}
            </Link>
            <Link to={user?.role === "ADMIN" ? "/admin" : "/app/profile"} className="rounded-md p-1 hover:bg-cloud" aria-label="Profile">
              <Avatar name={user?.name ?? "?"} size="sm" />
            </Link>
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">{children ?? <Outlet />}</main>
      </div>
    </div>
  );
}
