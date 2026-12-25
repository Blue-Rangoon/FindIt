import { useState, type ReactNode } from "react";
import { useForm, type UseFormRegisterReturn } from "react-hook-form";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { Logo } from "../components/layout";
import { Button, Field, inputCls } from "../components/ui";
import { useAuth, useToast } from "../context/AppContext";
import { apiErrorMessage } from "../services/data";
import { DEPARTMENTS } from "../types";
import { UNIVERSITY_DOMAIN } from "../utils/config";
import { cn } from "../utils/cn";

function AuthShell({ title, subtitle, children, footer }: { title: string; subtitle: string; children: ReactNode; footer: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-cloud">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex h-16 max-w-7xl items-center px-4 sm:px-6">
          <Logo />
        </div>
      </header>
      <main className="flex flex-1 items-center justify-center px-4 py-10">
        <div className="w-full max-w-md">
          <div className="rounded-xl border border-line bg-surface p-6 shadow-sm sm:p-8">
            <h1 className="text-2xl font-extrabold tracking-tight text-ink">{title}</h1>
            <p className="mt-1.5 text-sm text-muted">{subtitle}</p>
            <div className="mt-6">{children}</div>
          </div>
          <div className="mt-5 text-center text-sm text-muted">{footer}</div>
        </div>
      </main>
    </div>
  );
}

function PasswordField({
  id,
  label,
  reg,
  error,
  autoComplete,
  hint,
}: {
  id: string;
  label: string;
  reg: UseFormRegisterReturn;
  error?: string;
  autoComplete: string;
  hint?: string;
}) {
  const [show, setShow] = useState(false);
  return (
    <Field label={label} error={error} required hint={hint}>
      <div className="relative">
        <input id={id} type={show ? "text" : "password"} autoComplete={autoComplete} className={cn(inputCls, "pr-11")} {...reg} />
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
  );
}

const EMAIL_PATTERN = { value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: "Enter a valid email address" };

export function LoginPage() {
  const { user, login, logout, ready } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [serverError, setServerError] = useState<string>();
  const [remember, setRemember] = useState(true);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<{ email: string; password: string }>();

  if (ready && user && user.role !== "ADMIN") return <Navigate to="/app" replace />;

  const onSubmit = async (values: { email: string; password: string }) => {
    setServerError(undefined);
    try {
      const u = await login(values.email.trim(), values.password);
      if (u.role === "ADMIN") {
        await logout();
        setServerError("Administrator accounts sign in through the Admin Portal.");
        return;
      }
      toast.push("success", `Welcome back, ${u.name.split(" ")[0]}`, "You have logged in successfully.");
      navigate("/app", { replace: true });
    } catch (e) {
      setServerError(apiErrorMessage(e, "Login failed. Please check your details."));
    }
  };

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Log in to your FindIt student account."
      footer={
        <>
          New to FindIt?{" "}
          <Link to="/register" className="font-semibold text-brand-dark hover:underline">
            Create an account
          </Link>
          <span className="mx-2 text-line">|</span>
          <Link to="/admin/login" className="inline-flex items-center gap-1 font-semibold text-ink hover:text-brand-dark">
            <i className="bi bi-shield-lock" /> Admin Portal
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {serverError && (
          <div className="flex items-start gap-2.5 rounded-md border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700" role="alert">
            <i className="bi bi-exclamation-circle-fill mt-0.5" />
            <span>{serverError}</span>
          </div>
        )}
        <Field label="University email" error={errors.email?.message} required>
          <input
            id="email"
            type="email"
            autoComplete="email"
            placeholder={`you@${UNIVERSITY_DOMAIN}`}
            className={inputCls}
            {...register("email", { required: "University email is required", pattern: EMAIL_PATTERN })}
          />
        </Field>
        <PasswordField id="password" label="Password" reg={register("password", { required: "Password is required" })} error={errors.password?.message} autoComplete="current-password" />
        <div className="flex items-center justify-between">
          <label className="flex cursor-pointer items-center gap-2 text-sm text-muted">
            <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="h-4 w-4 rounded border-line accent-[#0095FF]" />
            Remember me
          </label>
          <button
            type="button"
            className="text-sm font-semibold text-brand-dark hover:underline"
            onClick={() => toast.push("info", "Password reset", "A reset link will be sent to your university email once the backend is connected.")}
          >
            Forgot password?
          </button>
        </div>
        <Button type="submit" className="w-full" loading={isSubmitting}>
          <i className="bi bi-box-arrow-in-right" /> Log In
        </Button>
      </form>
    </AuthShell>
  );
}

export function RegisterPage() {
  const { user, register: registerUser, ready } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [serverError, setServerError] = useState<string>();
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<{
    name: string;
    email: string;
    rollNumber: string;
    department: string;
    password: string;
    confirmPassword: string;
  }>();

  if (ready && user) return <Navigate to={user.role === "ADMIN" ? "/admin" : "/app"} replace />;

  const onSubmit = async (values: { name: string; email: string; rollNumber: string; department: string; password: string }) => {
    setServerError(undefined);
    try {
      const u = await registerUser({
        name: values.name.trim(),
        email: values.email.trim().toLowerCase(),
        rollNumber: values.rollNumber.trim().toUpperCase(),
        department: values.department,
        password: values.password,
      });
      toast.push("success", "Account created", `Welcome to FindIt, ${u.name.split(" ")[0]}. Your anonymous ID is ${u.anonymousId}.`);
      navigate("/app", { replace: true });
    } catch (e) {
      setServerError(apiErrorMessage(e, "Registration failed. Please try again."));
    }
  };

  return (
    <AuthShell
      title="Create your account"
      subtitle="Join FindIt with your university email. Your identity stays anonymous to other students."
      footer={
        <>
          Already have an account?{" "}
          <Link to="/login" className="font-semibold text-brand-dark hover:underline">
            Log in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {serverError && (
          <div className="flex items-start gap-2.5 rounded-md border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700" role="alert">
            <i className="bi bi-exclamation-circle-fill mt-0.5" />
            <span>{serverError}</span>
          </div>
        )}
        <Field label="Full name" error={errors.name?.message} required>
          <input id="name" autoComplete="name" placeholder="e.g. Aisha Rahman" className={inputCls} {...register("name", { required: "Full name is required", minLength: { value: 3, message: "Enter your full name" } })} />
        </Field>
        <Field label="University email" error={errors.email?.message} required hint={`Must be your official @${UNIVERSITY_DOMAIN} address.`}>
          <input
            id="email"
            type="email"
            autoComplete="email"
            placeholder={`you@${UNIVERSITY_DOMAIN}`}
            className={inputCls}
            {...register("email", {
              required: "University email is required",
              pattern: EMAIL_PATTERN,
              validate: (v) => v.trim().toLowerCase().endsWith(`@${UNIVERSITY_DOMAIN}`) || `Use your university email (@${UNIVERSITY_DOMAIN})`,
            })}
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Roll number" error={errors.rollNumber?.message} required>
            <input id="rollNumber" placeholder="e.g. CS-2023-042" className={inputCls} {...register("rollNumber", { required: "Roll number is required" })} />
          </Field>
          <Field label="Department" error={errors.department?.message} required>
            <select id="department" className={inputCls} {...register("department", { required: "Select your department" })}>
              <option value="">Select department</option>
              {DEPARTMENTS.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </Field>
        </div>
        <PasswordField
          id="password"
          label="Password"
          autoComplete="new-password"
          hint="At least 8 characters, with a letter and a number."
          error={errors.password?.message}
          reg={register("password", {
            required: "Password is required",
            minLength: { value: 8, message: "Use at least 8 characters" },
            validate: (v) => (/[A-Za-z]/.test(v) && /\d/.test(v)) || "Use at least one letter and one number",
          })}
        />
        <Field label="Confirm password" error={errors.confirmPassword?.message} required>
          <input
            id="confirmPassword"
            type="password"
            autoComplete="new-password"
            className={inputCls}
            {...register("confirmPassword", {
              required: "Please confirm your password",
              validate: (v) => v === watch("password") || "Passwords do not match",
            })}
          />
        </Field>
        <Button type="submit" className="w-full" loading={isSubmitting}>
          <i className="bi bi-person-plus" /> Create Account
        </Button>
        <p className="text-center text-xs leading-relaxed text-muted">
          By creating an account you agree to the FindIt Terms of Service. Your real identity is only visible to the Lost &amp; Found office.
        </p>
      </form>
    </AuthShell>
  );
}
