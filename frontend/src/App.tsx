import type { ReactNode } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { DashboardShell, type ShellItem } from "./components/layout";
import { AuthProvider, ToastProvider, useAuth } from "./context/AppContext";
import { LoginPage, RegisterPage } from "./pages/Auth";
import Landing from "./pages/Landing";
import ReportDetail from "./pages/ReportDetail";
import CreateReport from "./pages/CreateReport";
import { ForbiddenPage, NotFoundPage } from "./pages/Errors";
import {
  BrowsePage,
  MyReportsPage,
  MyResponsesPage,
  NotificationsPage,
  ProfilePage,
  RecoveryDetailPage,
  RecoveryListPage,
  StudentOverview,
} from "./pages/StudentPages";
import AdminLogin from "./pages/admin/AdminLogin";
import AdminOverview from "./pages/admin/AdminOverview";
import AdminReports from "./pages/admin/AdminReports";
import AdminResponses from "./pages/admin/AdminResponses";
import AdminCases from "./pages/admin/AdminCases";
import AdminCaseDetail from "./pages/admin/AdminCaseDetail";
import AdminOfficeItems from "./pages/admin/AdminOfficeItems";
import AdminCctv from "./pages/admin/AdminCctv";
import AdminStudents from "./pages/admin/AdminStudents";
import AdminAudit from "./pages/admin/AdminAudit";
import AdminSettings from "./pages/admin/AdminSettings";

const STUDENT_NAV: ShellItem[] = [
  { to: "/app", label: "Overview", icon: "bi-house", end: true },
  { to: "/app/browse", label: "Browse Reports", icon: "bi-search" },
  { to: "/app/my-lost", label: "My Lost Reports", icon: "bi-question-circle" },
  { to: "/app/my-found", label: "My Found Reports", icon: "bi-box-seam" },
  { to: "/app/responses", label: "My Responses", icon: "bi-reply-all" },
  { to: "/app/recovery", label: "Recovery Tracking", icon: "bi-diagram-3" },
  { to: "/app/notifications", label: "Notifications", icon: "bi-bell" },
  { to: "/app/profile", label: "Profile", icon: "bi-person-circle" },
];

const ADMIN_NAV: ShellItem[] = [
  { to: "/admin", label: "Overview", icon: "bi-speedometer2", end: true },
  { to: "/admin/reports", label: "All Reports", icon: "bi-collection" },
  { to: "/admin/responses", label: "Finder Responses", icon: "bi-reply-all" },
  { to: "/admin/cases", label: "Recovery Cases", icon: "bi-diagram-3" },
  { to: "/admin/receipts", label: "Physical Item Receipts", icon: "bi-box-arrow-in-down" },
  { to: "/admin/collections", label: "Collection Management", icon: "bi-bag-check" },
  { to: "/admin/office-items", label: "Office-Found Items", icon: "bi-building" },
  { to: "/admin/cctv", label: "CCTV Requests", icon: "bi-camera-video" },
  { to: "/admin/students", label: "Student Directory", icon: "bi-people" },
  { to: "/admin/notifications", label: "Notifications", icon: "bi-bell" },
  { to: "/admin/audit", label: "Audit Logs", icon: "bi-journal-text" },
  { to: "/admin/settings", label: "Settings", icon: "bi-gear" },
];

function LoadingScreen() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-cloud">
      <div className="flex items-center gap-3 text-muted">
        <i className="bi bi-arrow-repeat animate-spin text-2xl text-brand" />
        <span className="text-sm font-semibold">Connecting to FindIt…</span>
      </div>
    </div>
  );
}

/** Student area: signed-in students only. Admins are sent to the Admin Portal. */
function RequireStudent({ children }: { children: ReactNode }) {
  const { user, ready } = useAuth();
  if (!ready) return <LoadingScreen />;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role === "ADMIN") return <Navigate to="/admin" replace />;
  return <>{children}</>;
}

/** Admin area: administrators only. Everyone else is sent to the Admin Portal sign-in. */
function RequireAdmin({ children }: { children: ReactNode }) {
  const { user, ready } = useAuth();
  if (!ready) return <LoadingScreen />;
  if (!user) return <Navigate to="/admin/login" replace />;
  if (user.role !== "ADMIN") return <ForbiddenPage />;
  return <>{children}</>;
}

function StudentShell() {
  return (
    <DashboardShell items={STUDENT_NAV} baseLabel="Student Dashboard">
      <Routes>
        <Route index element={<StudentOverview />} />
        <Route path="browse" element={<BrowsePage />} />
        <Route path="my-lost" element={<MyReportsPage type="LOST" />} />
        <Route path="my-found" element={<MyReportsPage type="FOUND" />} />
        <Route path="responses" element={<MyResponsesPage />} />
        <Route path="recovery" element={<RecoveryListPage />} />
        <Route path="recovery/:id" element={<RecoveryDetailPage />} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="profile" element={<ProfilePage />} />
        <Route path="report/new" element={<CreateReport />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </DashboardShell>
  );
}

function AdminShell() {
  return (
    <DashboardShell items={ADMIN_NAV} baseLabel="Admin Portal">
      <Routes>
        <Route index element={<AdminOverview />} />
        <Route path="reports" element={<AdminReports />} />
        <Route path="responses" element={<AdminResponses />} />
        <Route path="cases" element={<AdminCases initialTab="all" />} />
        <Route path="cases/:id" element={<AdminCaseDetail />} />
        <Route path="receipts" element={<AdminCases initialTab="receipts" />} />
        <Route path="verification" element={<AdminCases initialTab="verification" />} />
        <Route path="collections" element={<AdminCases initialTab="ready" />} />
        <Route path="office-items" element={<AdminOfficeItems />} />
        <Route path="cctv" element={<AdminCctv />} />
        <Route path="students" element={<AdminStudents />} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="audit" element={<AdminAudit />} />
        <Route path="settings" element={<AdminSettings />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </DashboardShell>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/reports/:id" element={<ReportDetail />} />
          <Route path="/admin/login" element={<AdminLogin />} />
          <Route
            path="/app/*"
            element={
              <RequireStudent>
                <StudentShell />
              </RequireStudent>
            }
          />
          <Route
            path="/admin/*"
            element={
              <RequireAdmin>
                <AdminShell />
              </RequireAdmin>
            }
          />
          <Route path="/403" element={<ForbiddenPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </AuthProvider>
    </ToastProvider>
  );
}
