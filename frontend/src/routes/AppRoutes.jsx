import React, { Suspense, lazy } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuthStore } from '../store/useAuthStore';
import { AppLayout } from '../layouts/AppLayout';
import { Skeleton } from '../components/ui/Primitives';

const HomePage = lazy(() => import('../features/home/HomePage'));
const LoginPage = lazy(() => import('../features/auth/LoginPage'));
const RegisterPage = lazy(() => import('../features/auth/RegisterPage'));
const ForgotPasswordPage = lazy(() => import('../features/auth/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('../features/auth/ResetPasswordPage'));
const VerifyEmailPage = lazy(() => import('../features/auth/VerifyEmailPage'));

const DashboardPage = lazy(() => import('../features/dashboard/DashboardPage'));
const TasksPage = lazy(() => import('../features/tasks/TasksPage'));
const GoalsPage = lazy(() => import('../features/goals/GoalsPage'));
const HabitsPage = lazy(() => import('../features/habits/HabitsPage'));
const CalendarPage = lazy(() => import('../features/calendar/CalendarPage'));
const NotesPage = lazy(() => import('../features/notes/NotesPage'));
const FocusPage = lazy(() => import('../features/focus/FocusPage'));
const FinancePage = lazy(() => import('../features/finance/FinancePage'));
const JournalPage = lazy(() => import('../features/journal/JournalPage'));
const AnalyticsPage = lazy(() => import('../features/analytics/AnalyticsPage'));
const SettingsPage = lazy(() => import('../features/settings/SettingsPage'));

function PageLoader() {
  return (
    <div className="p-6 space-y-4">
      <Skeleton className="h-10 w-64" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}

function ProtectedRoute({ children }) {
  const { user, isBootstrapping } = useAuthStore();
  if (isBootstrapping) return <PageLoader />;
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

function PublicOnlyRoute({ children }) {
  const { user, isBootstrapping } = useAuthStore();
  if (isBootstrapping) return <PageLoader />;
  if (user) return <Navigate to="/" replace />;
  return children;
}

function RootEntry() {
  const { user, isBootstrapping } = useAuthStore();
  if (isBootstrapping) return <HomePage />;
  if (!user) return <HomePage />;
  return <AppLayout />;
}

export function AppRoutes() {
  const user = useAuthStore((s) => s.user);

  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        <Route path="/home" element={<HomePage />} />
        <Route path="/login" element={<PublicOnlyRoute><LoginPage /></PublicOnlyRoute>} />
        <Route path="/register" element={<PublicOnlyRoute><RegisterPage /></PublicOnlyRoute>} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/verify-email" element={<VerifyEmailPage />} />

        <Route path="/" element={<RootEntry />}>
          {user && <Route index element={<DashboardPage />} />}
        </Route>

        <Route
          element={
            <ProtectedRoute>
              <AppLayout />
            </ProtectedRoute>
          }
        >
          <Route path="dashboard" element={<DashboardPage />} />
          <Route path="tasks" element={<TasksPage />} />
          <Route path="goals" element={<GoalsPage />} />
          <Route path="habits" element={<HabitsPage />} />
          <Route path="calendar" element={<CalendarPage />} />
          <Route path="notes" element={<NotesPage />} />
          <Route path="focus" element={<FocusPage />} />
          <Route path="finance" element={<FinancePage />} />
          <Route path="journal" element={<JournalPage />} />
          <Route path="analytics" element={<AnalyticsPage />} />
          <Route path="settings" element={<SettingsPage />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
