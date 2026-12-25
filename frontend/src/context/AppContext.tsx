import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  fetchSessionUser,
  getMode,
  isDemo,
  login as svcLogin,
  logout as svcLogout,
  probeBackend,
  register as svcRegister,
  resetDemoData,
  setMode,
  type Mode,
} from "../services/data";
import type { RegisterInput, User } from "../types";

/* ------------------------------ toasts ----------------------------- */

export interface Toast {
  id: number;
  kind: "success" | "error" | "info";
  title: string;
  message?: string;
}

interface ToastCtx {
  toasts: Toast[];
  push: (kind: Toast["kind"], title: string, message?: string) => void;
  dismiss: (id: number) => void;
}

const ToastContext = createContext<ToastCtx>({ toasts: [], push: () => {}, dismiss: () => {} });
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const counter = useRef(0);

  const dismiss = useCallback((id: number) => {
    setToasts((t) => t.filter((x) => x.id !== id));
  }, []);

  const push = useCallback(
    (kind: Toast["kind"], title: string, message?: string) => {
      const id = ++counter.current;
      setToasts((t) => [...t.slice(-3), { id, kind, title, message }]);
      window.setTimeout(() => dismiss(id), 5000);
    },
    [dismiss]
  );

  const icon = (kind: Toast["kind"]) =>
    kind === "success" ? "bi-check-circle-fill" : kind === "error" ? "bi-exclamation-circle-fill" : "bi-info-circle-fill";

  return (
    <ToastContext.Provider value={{ toasts, push, dismiss }}>
      {children}
      <div className="pointer-events-none fixed bottom-4 right-4 z-[110] flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="animate-toast pointer-events-auto flex items-start gap-3 rounded-lg border border-line bg-surface p-4 shadow-lg shadow-slate-900/5"
            role="status"
          >
            <i
              className={`bi ${icon(t.kind)} mt-0.5 text-lg ${
                t.kind === "success" ? "text-emerald-500" : t.kind === "error" ? "text-accent" : "text-brand"
              }`}
            />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-ink">{t.title}</p>
              {t.message && <p className="mt-0.5 text-sm text-muted">{t.message}</p>}
            </div>
            <button
              onClick={() => dismiss(t.id)}
              className="text-muted hover:text-ink"
              aria-label="Dismiss notification"
            >
              <i className="bi bi-x-lg text-sm" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

/* ------------------------------- theme ------------------------------ */

export type Theme = "light" | "dark";
const THEME_KEY = "findit-theme";

function readTheme(): Theme {
  try {
    const stored = localStorage.getItem(THEME_KEY);
    if (stored === "dark" || stored === "light") return stored;
  } catch {
    /* storage unavailable */
  }
  if (typeof window !== "undefined" && window.matchMedia?.("(prefers-color-scheme: dark)").matches) return "dark";
  return "light";
}

/* ------------------------------- auth ------------------------------ */

interface AuthCtx {
  user: User | null;
  mode: Mode;
  ready: boolean;
  theme: Theme;
  toggleTheme: () => void;
  login: (email: string, password: string) => Promise<User>;
  register: (input: RegisterInput) => Promise<User>;
  logout: () => Promise<void>;
  reconnect: () => Promise<boolean>;
  resetDemo: () => void;
}

const AuthContext = createContext<AuthCtx | null>(null);

export function useAuth(): AuthCtx {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [mode, setModeState] = useState<Mode>(getMode());
  const [ready, setReady] = useState(false);
  const [theme, setTheme] = useState<Theme>(readTheme);
  const toast = useToast();

  const refreshMode = useCallback(() => setModeState(getMode()), []);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      /* storage unavailable */
    }
  }, [theme]);

  const toggleTheme = useCallback(() => setTheme((t) => (t === "dark" ? "light" : "dark")), []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      await probeBackend();
      if (cancelled) return;
      refreshMode();
      const sessionUser = await fetchSessionUser();
      if (!cancelled) {
        setUser(sessionUser);
        setReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [refreshMode]);

  useEffect(() => {
    const onExpired = () => {
      setUser(null);
      toast.push("error", "Session expired", "Please log in again to continue.");
    };
    window.addEventListener("findit:session-expired", onExpired);
    return () => window.removeEventListener("findit:session-expired", onExpired);
  }, [toast]);

  const login = useCallback(async (email: string, password: string) => {
    const u = await svcLogin(email, password);
    setUser(u);
    return u;
  }, []);

  const register = useCallback(async (input: RegisterInput) => {
    const u = await svcRegister(input);
    setUser(u);
    return u;
  }, []);

  const logout = useCallback(async () => {
    await svcLogout();
    setUser(null);
  }, []);

  const reconnect = useCallback(async () => {
    const ok = await probeBackend();
    refreshMode();
    if (ok) {
      // Switching to live mode: drop any demo session so demo data is
      // never mistaken for real backend records.
      setUser(null);
      toast.push("success", "Connected to live backend", "You are now using real backend data.");
    } else {
      toast.push("info", "Backend still unreachable", "Check that the Flask server is running, then try again.");
    }
    return ok;
  }, [refreshMode, toast]);

  const resetDemo = useCallback(() => {
    resetDemoData();
    setUser(null);
    setMode("demo");
    refreshMode();
    toast.push("success", "Sample dataset restored", "Local sample records are back to their original state.");
  }, [refreshMode, toast]);

  const value = useMemo<AuthCtx>(
    () => ({ user, mode, ready, theme, toggleTheme, login, register, logout, reconnect, resetDemo }),
    [user, mode, ready, theme, toggleTheme, login, register, logout, reconnect, resetDemo]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export { isDemo };
