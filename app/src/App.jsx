import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { HrmsProvider } from './context/HrmsContext.jsx';
import { Layout } from './components/Layout.jsx';
import { DashboardPage } from './pages/DashboardPage.jsx';
import { EmployeesPage } from './pages/EmployeesPage.jsx';
import { AttendancePage } from './pages/AttendancePage.jsx';
import { LeavePage } from './pages/LeavePage.jsx';
import { PayrollPage } from './pages/PayrollPage.jsx';
import { OnboardingPage } from './pages/OnboardingPage.jsx';
import { ReportsPage } from './pages/ReportsPage.jsx';
import { WorkflowPage } from './pages/WorkflowPage.jsx';
import { AuditLogPage } from './pages/AuditLogPage.jsx';
import { SettingsPage } from './pages/SettingsPage.jsx';

export function App() {
  return (
    <HrmsProvider>
      <BrowserRouter>
        <Layout>
          <Routes>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/employees" element={<EmployeesPage />} />
            <Route path="/attendance" element={<AttendancePage />} />
            <Route path="/leave" element={<LeavePage />} />
            <Route path="/payroll" element={<PayrollPage />} />
            <Route path="/onboarding" element={<OnboardingPage />} />
            <Route path="/reports" element={<ReportsPage />} />
            <Route path="/workflow" element={<WorkflowPage />} />
            <Route path="/audit-log" element={<AuditLogPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Layout>
      </BrowserRouter>
    </HrmsProvider>
  );
}

export default App;
