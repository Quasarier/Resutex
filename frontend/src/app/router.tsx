import { Navigate, Outlet, Route, Routes } from 'react-router-dom';

import { AuthBootstrap } from '@/features/auth/AuthBootstrap';
import { GuestOnlyRoute, ProtectedRoute } from '@/features/auth/RouteGuards';
import { WorkspaceLayout } from '@/features/dashboard/WorkspaceLayout';
import { AccountSettingsPage } from '@/pages/AccountSettingsPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { ForgotPasswordPage } from '@/pages/ForgotPasswordPage';
import { FoundationPage } from '@/pages/FoundationPage';
import { LoginPage } from '@/pages/LoginPage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { RegisterPage } from '@/pages/RegisterPage';
import { ResetPasswordPage } from '@/pages/ResetPasswordPage';
import { ResumeDetailPage } from '@/pages/ResumeDetailPage';
import { ResumesPage } from '@/pages/ResumesPage';

function ProtectedWorkspace() {
  return (
    <ProtectedRoute>
      <WorkspaceLayout>
        <Outlet />
      </WorkspaceLayout>
    </ProtectedRoute>
  );
}

export function AppRouter() {
  return (
    <AuthBootstrap>
      <Routes>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />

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
          <Route path="/resumes/:resumeId" element={<ResumeDetailPage />} />
          <Route path="/settings" element={<AccountSettingsPage />} />
          <Route path="/system" element={<FoundationPage />} />
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </AuthBootstrap>
  );
}
