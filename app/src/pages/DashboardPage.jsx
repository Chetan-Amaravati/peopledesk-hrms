import React from 'react';
import { useHrms } from '../context/HrmsContext.jsx';
import { HrDashboard } from './dashboards/HrDashboard.jsx';
import { CeoDashboard } from './dashboards/CeoDashboard.jsx';
import { ManagerDashboard } from './dashboards/ManagerDashboard.jsx';
import { EmployeeDashboard } from './dashboards/EmployeeDashboard.jsx';

export function DashboardPage() {
  const { session } = useHrms();
  const role = session?.role || 'hr_admin';

  if (role === 'ceo') return <CeoDashboard />;
  if (role === 'manager') return <ManagerDashboard />;
  if (role === 'employee') return <EmployeeDashboard />;
  return <HrDashboard />;
}
