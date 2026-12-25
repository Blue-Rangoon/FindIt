import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { Logo, ThemeToggle } from "../../components/layout";
import { Button, Field, inputCls } from "../../components/ui";
import { useAuth, useToast } from "../../context/AppContext";
import { apiErrorMessage } from "../../services/data";
import { UNIVERSITY_DOMAIN } from "../../utils/config";
import { cn } from "../../utils/cn";

interface LoginForm {
  email: string;
  password: string;
}

export default function AdminLogin() {
  const { user, ready, login, logout } = useAuth();
  const { push } = useToast();
  const navigate = useNavigate();
  const [error, setError] = useState<string>();
  const [show, setShow] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>();

  if (ready && user?.role === "ADMIN") return <Navigate to="/admin" replace />;

  const onSubmit = async (v: LoginForm) => {
    setError(undefined);
    const email = v.email.trim().toLowerCase();
    if (!email.endsWith(`@${UNIVERSITY_DOMAIN}`)) {
      setError(`Enter your university administrator email (@${UNIVERSITY_DOMAIN}).`);
      return;
    }
    try {
      const u = await login(email, v.password);
      if (u.role !== "ADMIN") {
        await logout();
        setError("This account does not have administrator access. Students sign in from the student login page.");
        return;
      }
      push("success", "Signed in to the Admin Portal", `Welcome back, ${u.name}.`);
      navigate("/admin", { replace: true });
    } catch (e) {
      setError(apiErrorMessage(e, "Sign-in failed. Check your details and try again."));
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-cloud">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 sm:px-6">
          <Logo />
          <span className="ml-1 hidden rounded-md border border-line bg-cloud px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-muted sm:inline-flex">
            Admin Portal
          </span>
          <div className="ml-auto">
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <div className="animate-rise w-full max-w-md">
          <div className="mb-6 flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-inverse text-lg text-white">
              <i className="bi bi-shield-lock" />
            </span>
            <div>
              <h1 className="text-xl font-extrabold tracking-tight text-ink">Administrator sign in</h1>
              <p className="text-sm text-muted">Lost &amp; Found office staff only</p>
            </div>
          </div>

          <div className="rounded-xl border border-line bg-surface p-6 shadow-sm sm:p-7">
            <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
              {error && (
                <div className="flex items-start gap-2.5 rounded-md border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700" role="alert">
                  <i className="bi bi-exclamation-circle-fill mt-0.5" />
                  <span>{error}</span>
                </div>
              )}
              <Field label="University admin email" error={errors.email?.message} required>
                <input
                  type="email"
                  autoComplete="username"
                  placeholder={`admin@${UNIVERSITY_DOMAIN}`}
                  className={inputCls}
                  {...register("email", {
                    required: "Admin email is required",
                    pattern: { value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: "Enter a valid email address" },
                  })}
                />
              </Field>
              <Field label="Password" error={errors.password?.message} required>
                <div className="relative">
                  <input
                    type={show ? "text" : "password"}
                    autoComplete="current-password"
                    className={cn(inputCls, "pr-11")}
                    {...register("password", { required: "Password is required" })}
                  />
                  <button
                    type="button"
                    onClick={() => setShow((s) => !s)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1.5 text-muted hover:text-ink"
                    aria-label={show ? "Hide password" : "Show password"}
                  >
                    <i className={`bi ${show ? "bi-eye-slash" : "bi-eye"}`} />
                  </button>
                </div>
              </Field>
              <Button type="submit" className="w-full" size="lg" loading={isSubmitting}>
                <i className="bi bi-box-arrow-in-right" /> Sign in to Admin Portal
              </Button>
            </form>
          </div>

          <p className="mt-5 flex items-start gap-2 text-xs leading-relaxed text-muted">
            <i className="bi bi-info-circle mt-0.5 text-brand" />
            Access is limited to authorised staff. Every administrative action is recorded in the audit log.
          </p>
          <p className="mt-6 text-center text-sm text-muted">
            <Link to="/" className="font-semibold text-brand-dark hover:underline">
              Back to the FindIt website
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
