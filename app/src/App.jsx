import React, { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { HrmsProvider, useHrms } from './context/HrmsContext.jsx';
import { ThemeProvider } from './context/ThemeContext.jsx';
import { Layout } from './components/Layout.jsx';

const LoginPage = lazy(() => import('./pages/LoginPage.jsx').then((m) => ({ default: m.LoginPage })));
const DashboardPage = lazy(() => import('./pages/DashboardPage.jsx').then((m) => ({ default: m.DashboardPage })));
const EmployeesPage = lazy(() => import('./pages/EmployeesPage.jsx').then((m) => ({ default: m.EmployeesPage })));
const OrgChartPage = lazy(() => import('./pages/OrgChartPage.jsx').then((m) => ({ default: m.OrgChartPage })));
const AttendancePage = lazy(() => import('./pages/AttendancePage.jsx').then((m) => ({ default: m.AttendancePage })));
const LeavePage = lazy(() => import('./pages/LeavePage.jsx').then((m) => ({ default: m.LeavePage })));
const PayrollPage = lazy(() => import('./pages/PayrollPage.jsx').then((m) => ({ default: m.PayrollPage })));
const OnboardingPage = lazy(() => import('./pages/OnboardingPage.jsx').then((m) => ({ default: m.OnboardingPage })));
const ReportsPage = lazy(() => import('./pages/ReportsPage.jsx').then((m) => ({ default: m.ReportsPage })));
const WorkflowPage = lazy(() => import('./pages/WorkflowPage.jsx').then((m) => ({ default: m.WorkflowPage })));
const AuditLogPage = lazy(() => import('./pages/AuditLogPage.jsx').then((m) => ({ default: m.AuditLogPage })));
const SettingsPage = lazy(() => import('./pages/SettingsPage.jsx').then((m) => ({ default: m.SettingsPage })));

function RouteFallback() {
  return (
    <div className="min-h-screen bg-[#F4F6F9] dark:bg-slate-950 flex items-center justify-center">
      <div className="h-8 w-8 rounded-full border-2 border-slate-300 border-t-[#0F8B8D] animate-spin" aria-label="Loading page" />
    </div>
  );
}

function ProtectedRoute({ allowedRoles, children }) {
  const { session } = useHrms();
  if (!session) {
    return <Navigate to="/login" replace />;
  }
  if (allowedRoles && !allowedRoles.includes(session.role)) {
    return <Navigate to="/" replace />;
  }
  return <Layout>{children}</Layout>;
}

function AppRoutes() {
  const { company } = useHrms();

  return (
    <ThemeProvider accentColor={company?.accentColor || '#0F8B8D'}>
      <BrowserRouter>
        <Suspense fallback={<RouteFallback />}>
          <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <DashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/employees"
            element={
              <ProtectedRoute allowedRoles={['ceo', 'hr_admin', 'manager']}>
                <EmployeesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/org-chart"
            element={
              <ProtectedRoute>
                <OrgChartPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/attendance"
            element={
              <ProtectedRoute>
                <AttendancePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/leave"
            element={
              <ProtectedRoute>
                <LeavePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/payroll"
            element={
              <ProtectedRoute>
                <PayrollPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/onboarding"
            element={
              <ProtectedRoute allowedRoles={['hr_admin']}>
                <OnboardingPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/reports"
            element={
              <ProtectedRoute allowedRoles={['ceo', 'hr_admin']}>
                <ReportsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/workflow"
            element={
              <ProtectedRoute>
                <WorkflowPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/audit-log"
            element={
              <ProtectedRoute allowedRoles={['hr_admin']}>
                <AuditLogPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/settings"
            element={
              <ProtectedRoute allowedRoles={['hr_admin']}>
                <SettingsPage />
              </ProtectedRoute>
            }
          />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </ThemeProvider>
  );
}

export function App() {
  return (
    <HrmsProvider>
      <AppRoutes />
    </HrmsProvider>
  );
}

export default App;
