import { Link } from "react-router-dom";
import { Footer, Navbar } from "../components/layout";
import { Button } from "../components/ui";

export function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col bg-cloud">
      <Navbar />
      <main className="flex flex-1 items-center justify-center px-4 py-16">
        <div className="animate-rise max-w-md text-center">
          <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-brand-soft text-4xl text-brand-dark">
            <i className="bi bi-compass" />
          </span>
          <p className="mt-6 text-6xl font-extrabold tracking-tight text-ink">404</p>
          <h1 className="mt-2 text-xl font-bold text-ink">Page not found</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            The page you are looking for doesn&apos;t exist or may have moved. Let&apos;s get you back on track.
          </p>
          <div className="mt-7 flex flex-col justify-center gap-2 sm:flex-row">
            <Link to="/" className="inline-flex h-11 items-center justify-center gap-2 rounded-md bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-dark">
              <i className="bi bi-house" /> Go home
            </Link>
            <Link to="/app/browse" className="inline-flex h-11 items-center justify-center gap-2 rounded-md border border-line bg-surface px-5 text-sm font-semibold text-ink hover:border-brand hover:text-brand-dark">
              <i className="bi bi-search" /> Browse reports
            </Link>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}

export function ForbiddenPage() {
  return (
    <div className="flex min-h-screen flex-col bg-cloud">
      <Navbar />
      <main className="flex flex-1 items-center justify-center px-4 py-16">
        <div className="animate-rise max-w-md text-center">
          <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-accent-soft text-4xl text-accent-dark">
            <i className="bi bi-shield-lock" />
          </span>
          <p className="mt-6 text-6xl font-extrabold tracking-tight text-ink">403</p>
          <h1 className="mt-2 text-xl font-bold text-ink">Access restricted</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            This area is reserved for authorized administrators. If you believe this is a mistake, contact the Lost
            &amp; Found office.
          </p>
          <div className="mt-7 flex justify-center">
            <Button onClick={() => window.history.back()}>
              <i className="bi bi-arrow-left" /> Go back
            </Button>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
