import { Suspense, lazy } from 'react';
import { Loader2 } from 'lucide-react';
import { Outlet, Route, Routes } from 'react-router-dom';

import { AuthBootstrap } from '@/features/auth/AuthBootstrap';
import { GuestOnlyRoute, ProtectedRoute } from '@/features/auth/RouteGuards';
import { WorkspaceLayout } from '@/features/dashboard/WorkspaceLayout';
import { ForgotPasswordPage } from '@/pages/ForgotPasswordPage';
import { LoginPage } from '@/pages/LoginPage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { RegisterPage } from '@/pages/RegisterPage';
import { ResetPasswordPage } from '@/pages/ResetPasswordPage';

const LandingPage = lazy(() =>
  import('@/pages/LandingPage').then((m) => ({ default: m.LandingPage })),
);

const DashboardPage = lazy(() =>
  import('@/pages/DashboardPage').then((m) => ({ default: m.DashboardPage })),
);
const ResumesPage = lazy(() =>
  import('@/pages/ResumesPage').then((m) => ({ default: m.ResumesPage })),
);
const TemplatesPage = lazy(() =>
  import('@/pages/TemplatesPage').then((m) => ({ default: m.TemplatesPage })),
);
const ResumeEditorPage = lazy(() =>
  import('@/pages/ResumeEditorPage').then((m) => ({ default: m.ResumeEditorPage })),
);
const AccountSettingsPage = lazy(() =>
  import('@/pages/AccountSettingsPage').then((m) => ({ default: m.AccountSettingsPage })),
);
const FoundationPage = lazy(() =>
  import('@/pages/FoundationPage').then((m) => ({ default: m.FoundationPage })),
);

function RouteLoadingFallback() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-center gap-2 py-16 text-sm text-muted-foreground"
    >
      <Loader2 className="h-4 w-4 animate-spin text-primary" aria-hidden="true" />
      Loading workspace…
    </div>
  );
}

function ProtectedWorkspace() {
  return (
    <ProtectedRoute>
      <WorkspaceLayout>
        <Suspense fallback={<RouteLoadingFallback />}>
          <Outlet />
        </Suspense>
      </WorkspaceLayout>
    </ProtectedRoute>
  );
}

export function AppRouter() {
  return (
    <AuthBootstrap>
      <Routes>
        <Route
          path="/"
          element={
            <Suspense fallback={<div className="min-h-screen bg-background" />}>
              <LandingPage />
            </Suspense>
          }
        />

        <Route
          path="/login"
          element={
            <GuestOnlyRoute>
              <LoginPage />
            </GuestOnlyRoute>
          }
        />
        <Route
          path="/register"
          element={
            <GuestOnlyRoute>
              <RegisterPage />
            </GuestOnlyRoute>
          }
        />
        <Route
          path="/forgot-password"
          element={
            <GuestOnlyRoute>
              <ForgotPasswordPage />
            </GuestOnlyRoute>
          }
        />
        <Route
          path="/reset-password"
          element={
            <GuestOnlyRoute>
              <ResetPasswordPage />
            </GuestOnlyRoute>
          }
        />

        <Route element={<ProtectedWorkspace />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/resumes" element={<ResumesPage />} />
          <Route path="/templates" element={<TemplatesPage />} />
          <Route path="/resumes/:resumeId" element={<ResumeEditorPage />} />
          <Route path="/settings" element={<AccountSettingsPage />} />
          <Route path="/system" element={<FoundationPage />} />
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </AuthBootstrap>
  );
}
