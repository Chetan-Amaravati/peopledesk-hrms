import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Building2,
  CheckCircle2,
  Download,
  Edit2,
  Eye,
  EyeOff,
  List,
  Network,
  Plus,
  Search,
  Upload,
  UserCheck,
  Users,
} from 'lucide-react';
import { useHrms } from '../context/HrmsContext.jsx';
import {
  Badge,
  Button,
  Card,
  Drawer,
  StatCard,
  Table,
} from '../components/ui/index.js';
import { EmployeeProfileDrawer } from '../components/EmployeeProfileDrawer.jsx';
import { BulkEmployeeImportModal } from '../components/BulkEmployeeImportModal.jsx';
import {
  formatCurrency,
  formatDate,
  generateCompanyEmployeeId,
  maskEmail,
  maskMobile,
} from '../lib/formatters.js';
import {
  getTeamSubtreeIds,
  isPayrollMonthLocked,
  wouldCreateManagerCycle,
} from '../lib/v2Rules.js';
import {
  buildEmployeeMasterWorkbook,
  getDepartmentAccent,
} from '../lib/orgChart.js';
import { createDefaultOnboardingChecklist } from '../lib/reports.js';

const EMPLOYMENT_TYPES = ['Full-time', 'Contract', 'Intern'];
const STATUS_OPTIONS = ['Active', 'Notice Period', 'Exited'];

function getInitials(name = '') {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');
}

function statusTone(status) {
  if (status === 'Active') return 'green';
  if (status === 'Notice Period') return 'amber';
  return 'grey';
}

function validateEmployeeForm(form, employees, isEditing) {
  const errors = {};
  if (!form.name?.trim()) errors.name = 'Full name is required';
  if (!form.designation?.trim()) errors.designation = 'Designation is required';
  if (!form.department?.trim()) errors.department = 'Department is required';
  if (!form.joiningDate) errors.joiningDate = 'Joining date is required';
  if (!form.location?.trim()) errors.location = 'Location is required';

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!form.email?.trim()) {
    errors.email = 'Email is required';
  } else if (!emailRegex.test(form.email.trim())) {
    errors.email = 'Enter a valid email address';
  }

  const digits = String(form.mobile || '').replace(/\D/g, '');
  const isValidMobile =
    digits.length === 10 || (digits.length === 12 && digits.startsWith('91'));
  if (!form.mobile?.trim()) {
    errors.mobile = 'Mobile number is required';
  } else if (!isValidMobile) {
    errors.mobile = 'Enter a valid 10-digit mobile number';
  }

  if (form.status === 'Exited' && !form.lastWorkingDay) {
    errors.lastWorkingDay = 'Last working day is required for Exited status';
  }

  if (Number(form.basic || 0) < 5000) {
    errors.basic = 'Basic salary must be at least Rs 5,000';
  }

  if (isEditing && form.managerId && wouldCreateManagerCycle(employees, form.id, form.managerId)) {
    errors.managerId = 'Circular reporting detected — choose another manager';
  }

  return errors;
}

export function EmployeesPage() {
  const { session, company, state, dispatch, logAudit, showToast } = useHrms();
  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState('All');
  const [groupedView, setGroupedView] = useState(false);

  const [revealedMap, setRevealedMap] = useState({});
  const [selectedEmpId, setSelectedEmpId] = useState(null);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [formState, setFormState] = useState({
    id: '',
    name: '',
    designation: '',
    department: 'IT',
    joiningDate: '2026-12-14',
    employmentType: 'Full-time',
    location: 'Bengaluru',
    managerId: '',
    mobile: '',
    email: '',
    status: 'Active',
    lastWorkingDay: '',
    basic: 22000,
  });
  const [formErrors, setFormErrors] = useState({});
  const [bannerMessage, setBannerMessage] = useState('');

  const isHrAdmin = session?.role === 'hr_admin';
  const monthLocked = isPayrollMonthLocked(state.payrollRuns, state.month);

  const visibleBaseEmployees = useMemo(() => {
    if (session?.role === 'manager') {
      const ids = new Set([session.empId, ...getTeamSubtreeIds(state.employees, session.empId)]);
      return state.employees.filter((e) => ids.has(e.id));
    }
    return state.employees;
  }, [state.employees, session?.role, session?.empId]);

  useEffect(() => {
    const empParam = searchParams.get('emp');
    if (empParam && visibleBaseEmployees.some((e) => e.id === empParam)) {
      setSelectedEmpId(empParam);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, visibleBaseEmployees, setSearchParams]);

  const departments = useMemo(() => {
    const set = new Set([
      ...(company.departments || []),
      ...state.employees.map((e) => e.department),
    ]);
    return ['All', ...Array.from(set)];
  }, [company.departments, state.employees]);

  const deptChoices = useMemo(
    () => departments.filter((d) => d !== 'All'),
    [departments]
  );

  const filteredEmployees = useMemo(() => {
    const q = search.trim().toLowerCase();
    return visibleBaseEmployees.filter((emp) => {
      const matchesDept = deptFilter === 'All' || emp.department === deptFilter;
      const matchesStatus = statusFilter === 'All' || emp.status === statusFilter;
      const matchesType = typeFilter === 'All' || emp.employmentType === typeFilter;
      const matchesSearch =
        !q ||
        emp.id.toLowerCase().includes(q) ||
        emp.name.toLowerCase().includes(q) ||
        emp.designation.toLowerCase().includes(q) ||
        emp.department.toLowerCase().includes(q);
      return matchesDept && matchesStatus && matchesType && matchesSearch;
    });
  }, [visibleBaseEmployees, search, deptFilter, statusFilter, typeFilter]);

  const groupedEmployees = useMemo(() => {
    const groups = {};
    for (const emp of filteredEmployees) {
      if (!groups[emp.department]) groups[emp.department] = [];
      groups[emp.department].push(emp);
    }
    return Object.entries(groups);
  }, [filteredEmployees]);

  const selectedEmployee = useMemo(
    () => state.employees.find((e) => e.id === selectedEmpId) || null,
    [state.employees, selectedEmpId]
  );

  const summaryStats = useMemo(() => {
    const active = visibleBaseEmployees.filter((e) => e.status === 'Active').length;
    const noticeOrExit = visibleBaseEmployees.length - active;
    const managerIds = new Set(visibleBaseEmployees.map((e) => e.managerId).filter(Boolean));
    return {
      total: visibleBaseEmployees.length,
      active,
      noticeOrExit,
      managers: visibleBaseEmployees.filter((e) => managerIds.has(e.id)).length,
      depts: new Set(visibleBaseEmployees.map((e) => e.department)).size,
    };
  }, [visibleBaseEmployees]);

  const formManagerOptions = useMemo(
    () =>
      state.employees.filter(
        (candidate) =>
          candidate.status !== 'Exited' &&
          (!isEditing ||
            (candidate.id !== formState.id &&
              !wouldCreateManagerCycle(state.employees, formState.id, candidate.id)))
      ),
    [state.employees, isEditing, formState.id]
  );

  const handleReveal = (empId, fieldLabel, e) => {
    e?.stopPropagation();
    const key = `${empId}:${fieldLabel}`;
    const alreadyRevealed = Boolean(revealedMap[key]);
    setRevealedMap((prev) => ({ ...prev, [key]: !alreadyRevealed }));
    if (!alreadyRevealed) {
      logAudit(
        'Reveal Sensitive Field',
        `${empId} (${fieldLabel})`,
        'Masked',
        `Revealed by ${session?.roleLabel || 'User'}`
      );
      showToast(`${fieldLabel} revealed and recorded in Audit Log.`, 'info');
    }
  };

  const openAddDrawer = () => {
    const defaultMgr =
      state.employees.find((e) => e.level === 2 || e.level === 1) || state.employees[0];
    setIsEditing(false);
    setFormState({
      id: generateCompanyEmployeeId(state.employees, company.shortCode === 'VR' ? 'VR' : 'EMP'),
      name: '',
      designation: '',
      department: deptChoices[1] || deptChoices[0] || 'IT',
      joiningDate: '2026-12-14',
      employmentType: 'Full-time',
      location: company.city?.split(',')[0] || 'Bengaluru',
      managerId: defaultMgr?.id || '',
      mobile: '',
      email: '',
      status: 'Active',
      lastWorkingDay: '',
      basic: 22000,
    });
    setFormErrors({});
    setFormOpen(true);
  };

  const openEditDrawer = (emp, e) => {
    e?.stopPropagation();
    const existingStruct = state.salaryStructures?.[emp.id];
    setIsEditing(true);
    setFormState({
      ...emp,
      managerId: emp.managerId || '',
      lastWorkingDay: emp.lastWorkingDay || '',
      basic: existingStruct?.basic || 22000,
    });
    setFormErrors({});
    setFormOpen(true);
  };

  const handleSaveEmployee = (e) => {
    e.preventDefault();
    const errors = validateEmployeeForm(formState, state.employees, isEditing);
    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    const mgrObj = formState.managerId
      ? state.employees.find((m) => m.id === formState.managerId)
      : null;

    const basicNum = Math.round(Number(formState.basic) || 22000);
    const salaryStructure = {
      basic: basicNum,
      hra: Math.round(basicNum * 0.4),
      conveyance: 1600,
      special: Math.round(basicNum * 0.25),
      otherDeduction: state.salaryStructures?.[formState.id]?.otherDeduction || 0,
    };

    const payload = {
      id: formState.id,
      name: formState.name.trim(),
      designation: formState.designation.trim(),
      department: formState.department,
      joiningDate: formState.joiningDate,
      employmentType: formState.employmentType,
      location: formState.location.trim(),
      managerId: mgrObj ? mgrObj.id : null,
      manager: mgrObj ? mgrObj.name : '-',
      level: mgrObj ? Math.min(4, (mgrObj.level || 2) + 1) : 1,
      mobile: formState.mobile.trim(),
      email: formState.email.trim(),
      status: formState.status,
      lastWorkingDay: formState.lastWorkingDay || null,
      shiftId: formState.department === 'Operations' ? 'SH-OPS' : 'SH-GEN',
      salaryStructure: !isEditing || !monthLocked ? salaryStructure : undefined,
    };

    if (isEditing) {
      dispatch({ type: 'UPDATE_EMPLOYEE', payload });
      setBannerMessage(`Updated employee ${payload.id} (${payload.name}).`);
      showToast(`Saved changes for ${payload.name}.`, 'success');
    } else {
      dispatch({
        type: 'ADD_EMPLOYEE',
        payload: {
          ...payload,
          role: 'employee',
          bankName: 'HDFC Bank',
          bankAccount: `5010048829${String(4400 + state.employees.length).padStart(4, '0')}`,
          pan: `PDHRX${String(1000 + state.employees.length).padStart(4, '0')}M`,
          uan: `10099110${String(4100 + state.employees.length).padStart(4, '0')}`,
        },
      });
      setBannerMessage(
        `Added ${payload.id} (${payload.name}) with salary structure & leave balances initialized.`
      );
      showToast(`Added ${payload.name} (${payload.id}) — salary & leave ready.`, 'success');
    }
    setFormOpen(false);
  };

  const handleBulkImportConfirm = (validEmployees) => {
    dispatch({ type: 'IMPORT_EMPLOYEES', payload: { employees: validEmployees } });
    setBannerMessage(
      `Bulk imported ${validEmployees.length} employee(s) with salary structures and leave balances initialized.`
    );
    showToast(`Imported ${validEmployees.length} employee(s) cleanly.`, 'success');
  };

  const handleExportMaster = async () => {
    const buffer = await buildEmployeeMasterWorkbook(filteredEmployees, state.salaryStructures, {
      companyName: company.name,
      includeUnmaskedSalary: false,
    });
    const blob = new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${company.shortCode || 'PeopleDesk'}_Employee_Directory.xlsx`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast(`Exported ${filteredEmployees.length} employee records to Excel.`, 'success');
  };

  const handleReassignManager = (empId, newManagerId) => {
    dispatch({ type: 'REASSIGN_MANAGER', payload: { empId, newManagerId } });
    if (!wouldCreateManagerCycle(state.employees, empId, newManagerId)) {
      showToast('Reporting manager updated across directory & org chart.', 'success');
    }
  };

  const handleVerifyTrackedDoc = (empId, index, status) => {
    if (!state.onboardings?.[empId]) {
      const checklist = createDefaultOnboardingChecklist(empId);
      dispatch({ type: 'START_ONBOARDING', payload: checklist });
    }
    dispatch({
      type: 'UPDATE_ONBOARDING_DOC',
      payload: { employeeId: empId, index, status },
    });
    showToast('Document verification status updated.', 'success');
  };

  const columns = [
    {
      key: 'id',
      label: 'Emp ID',
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-[#1F3A5F] dark:text-teal-300 bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded-md">
          {row.id}
        </span>
      ),
    },
    {
      key: 'name',
      label: 'Employee',
      render: (row) => (
        <div className="flex items-center gap-2.5">
          <div
            className="h-8 w-8 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0 shadow-xs"
            style={{ backgroundColor: getDepartmentAccent(row.department) }}
          >
            {getInitials(row.name)}
          </div>
          <div className="min-w-0">
            <div className="font-semibold text-slate-900 dark:text-white whitespace-nowrap group-hover:text-[#0F8B8D] transition-colors">
              {row.name}
            </div>
            <div
              className="text-[11px] text-slate-500 dark:text-slate-400 max-w-[165px] truncate"
              title={row.designation}
            >
              {row.designation}
            </div>
          </div>
        </div>
      ),
    },
    {
      key: 'department',
      label: 'Dept',
      render: (row) => <Badge tone="navy">{row.department}</Badge>,
    },
    {
      key: 'manager',
      label: 'Reports To',
      render: (row) => (
        <span className="text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
          {row.manager || '-'}
        </span>
      ),
    },
    {
      key: 'mobile',
      label: 'Mobile',
      render: (row) => {
        const revealed = Boolean(revealedMap[`${row.id}:mobile`]);
        return (
          <div className="flex items-center gap-1 whitespace-nowrap">
            <span className="font-mono text-xs text-slate-700 dark:text-slate-300">
              {revealed ? row.mobile : maskMobile(row.mobile)}
            </span>
            <button
              type="button"
              onClick={(e) => handleReveal(row.id, 'mobile', e)}
              title={revealed ? 'Hide mobile' : 'Reveal mobile (logged)'}
              className="rounded-md p-1 text-slate-400 hover:bg-teal-50 dark:hover:bg-teal-950/50 hover:text-[#0F8B8D] transition-colors cursor-pointer"
            >
              {revealed ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            </button>
          </div>
        );
      },
    },
    {
      key: 'email',
      label: 'Email',
      render: (row) => {
        const revealed = Boolean(revealedMap[`${row.id}:email`]);
        return (
          <div className="flex items-center gap-1 whitespace-nowrap">
            <span
              className="text-xs text-slate-700 dark:text-slate-300 max-w-[140px] truncate"
              title={revealed ? row.email : maskEmail(row.email)}
            >
              {revealed ? row.email : maskEmail(row.email)}
            </span>
            <button
              type="button"
              onClick={(e) => handleReveal(row.id, 'email', e)}
              title={revealed ? 'Hide email' : 'Reveal email (logged)'}
              className="rounded-md p-1 text-slate-400 hover:bg-teal-50 dark:hover:bg-teal-950/50 hover:text-[#0F8B8D] transition-colors cursor-pointer"
            >
              {revealed ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            </button>
          </div>
        );
      },
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => (
        <Badge tone={statusTone(row.status)} dot>
          {row.status}
        </Badge>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (row) => (
        <div className="flex items-center justify-end gap-1 whitespace-nowrap">
          <Button
            variant="ghost"
            size="sm"
            className="px-2"
            onClick={(e) => {
              e.stopPropagation();
              setSelectedEmpId(row.id);
            }}
          >
            Profile
          </Button>
          {isHrAdmin && (
            <Button
              variant="ghost"
              size="sm"
              className="px-2"
              title={`Edit ${row.name}`}
              onClick={(e) => openEditDrawer(row, e)}
            >
              <Edit2 className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      {bannerMessage && (
        <div className="flex items-center justify-between rounded-2xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/90 dark:bg-emerald-950/40 px-4 py-3 text-sm text-emerald-800 dark:text-emerald-200 shadow-xs">
          <span className="flex items-center gap-2 font-medium">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            {bannerMessage}
          </span>
          <button
            type="button"
            onClick={() => setBannerMessage('')}
            className="text-xs font-semibold underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Balanced 4-Card Summary Strip */}
      <div className="grid grid-cols-4 gap-4">
        <StatCard
          label="Visible Roster"
          value={summaryStats.total}
          subtext={`${filteredEmployees.length} matching filters`}
          icon={Users}
          tone="navy"
        />
        <StatCard
          label="Active Employees"
          value={summaryStats.active}
          subtext={`${summaryStats.noticeOrExit} Notice / Exited`}
          icon={UserCheck}
          tone="green"
        />
        <StatCard
          label="Managers & Leads"
          value={summaryStats.managers}
          subtext="With direct reporting lines"
          icon={Network}
          tone="teal"
          to="/org-chart"
        />
        <StatCard
          label="Departments"
          value={summaryStats.depts}
          subtext={company.name}
          icon={Building2}
          tone="amber"
        />
      </div>

      {/* Structured Filter & Actions Toolbar */}
      <Card bodyClassName="p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, ID or role..."
                aria-label="Search employees"
                className="pl-9 pr-3 py-1.5 w-64 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/80 text-xs font-medium text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-800 transition-colors focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
              />
            </div>

            <select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              aria-label="Filter by department"
              className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
            >
              {departments.map((d) => (
                <option key={d} value={d}>
                  {d === 'All' ? 'All Departments' : d}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter by status"
              className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
            >
              <option value="All">All Statuses</option>
              {STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              aria-label="Filter by employment type"
              className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
            >
              <option value="All">All Types</option>
              {EMPLOYMENT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1 border border-slate-200/70 dark:border-slate-700 shrink-0">
            <button
              type="button"
              onClick={() => setGroupedView(false)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-all cursor-pointer ${
                !groupedView
                  ? 'bg-white dark:bg-slate-900 text-[#1F3A5F] dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              Table
            </button>
            <button
              type="button"
              onClick={() => setGroupedView(true)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-all cursor-pointer ${
                groupedView
                  ? 'bg-white dark:bg-slate-900 text-[#1F3A5F] dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Building2 className="h-3.5 w-3.5" />
              By Dept
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 pt-2.5 border-t border-slate-100 dark:border-slate-800">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Showing <span className="font-semibold text-slate-700 dark:text-slate-200">{filteredEmployees.length}</span> of{' '}
            <span className="font-semibold text-slate-700 dark:text-slate-200">{visibleBaseEmployees.length}</span> employees · Contact & salary masked by default
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Link to="/org-chart">
              <Button variant="secondary" size="sm">
                <Network className="h-3.5 w-3.5" />
                Org Chart
              </Button>
            </Link>
            <Button variant="secondary" size="sm" onClick={handleExportMaster}>
              <Download className="h-3.5 w-3.5" />
              Export
            </Button>
            {isHrAdmin && (
              <>
                <Button variant="secondary" size="sm" onClick={() => setImportModalOpen(true)}>
                  <Upload className="h-3.5 w-3.5" />
                  Import
                </Button>
                <Button size="sm" onClick={openAddDrawer}>
                  <Plus className="h-3.5 w-3.5" />
                  Add Employee
                </Button>
              </>
            )}
          </div>
        </div>
      </Card>

      {groupedView ? (
        <div className="space-y-4">
          {groupedEmployees.length === 0 ? (
            <Card>
              <p className="text-center text-sm text-slate-500 py-6">
                No employees match the current filters.
              </p>
            </Card>
          ) : (
            groupedEmployees.map(([dept, list]) => (
              <Card
                key={dept}
                title={`${dept} Department`}
                subtitle={`${list.length} team member(s)`}
                action={<Badge tone="teal">{list.length}</Badge>}
              >
                <Table
                  compact
                  columns={columns}
                  data={list}
                  onRowClick={(row) => setSelectedEmpId(row.id)}
                />
              </Card>
            ))
          )}
        </div>
      ) : (
        <Card bodyClassName="p-0">
          <Table
            compact
            columns={columns}
            data={filteredEmployees}
            onRowClick={(row) => setSelectedEmpId(row.id)}
            emptyMessage="No employees match the selected search or filters."
          />
        </Card>
      )}

      {/* Full 6-Tab Profile Drawer */}
      <EmployeeProfileDrawer
        employee={selectedEmployee}
        state={state}
        session={session}
        revealedMap={revealedMap}
        onReveal={handleReveal}
        onSelectEmployee={(empId) => setSelectedEmpId(empId)}
        onEditEmployee={openEditDrawer}
        onReassignManager={handleReassignManager}
        onVerifyTrackedDoc={handleVerifyTrackedDoc}
        onClose={() => setSelectedEmpId(null)}
      />

      {/* Bulk CSV / Excel Import Modal */}
      <BulkEmployeeImportModal
        open={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        state={state}
        onConfirmImport={handleBulkImportConfirm}
      />

      {/* Add / Edit Employee Drawer */}
      <Drawer
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={isEditing ? `Edit Employee (${formState.id})` : `Add Employee (${formState.id})`}
        subtitle="Adding an employee automatically initializes leave balances & a salary structure."
        footer={
          <>
            <Button variant="secondary" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="employee-form">
              {isEditing ? 'Save Changes' : 'Create Employee'}
            </Button>
          </>
        }
      >
        <form id="employee-form" onSubmit={handleSaveEmployee} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Employee ID
              </label>
              <input
                type="text"
                value={formState.id}
                disabled
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 px-3 py-2 text-sm text-slate-600 dark:text-slate-300 font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Status *
              </label>
              <select
                value={formState.status}
                onChange={(e) => setFormState({ ...formState, status: e.target.value })}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
              >
                {STATUS_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Full Name *
            </label>
            <input
              type="text"
              value={formState.name}
              onChange={(e) => setFormState({ ...formState, name: e.target.value })}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
            />
            {formErrors.name && <p className="mt-1 text-xs text-red-600">{formErrors.name}</p>}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Designation *
              </label>
              <input
                type="text"
                value={formState.designation}
                onChange={(e) => setFormState({ ...formState, designation: e.target.value })}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
              />
              {formErrors.designation && (
                <p className="mt-1 text-xs text-red-600">{formErrors.designation}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Department *
              </label>
              <select
                value={formState.department}
                onChange={(e) => setFormState({ ...formState, department: e.target.value })}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
              >
                {deptChoices.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Joining Date *
              </label>
              <input
                type="date"
                value={formState.joiningDate}
                onChange={(e) => setFormState({ ...formState, joiningDate: e.target.value })}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
              />
              {formErrors.joiningDate && (
                <p className="mt-1 text-xs text-red-600">{formErrors.joiningDate}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Employment Type
              </label>
              <select
                value={formState.employmentType}
                onChange={(e) => setFormState({ ...formState, employmentType: e.target.value })}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
              >
                {EMPLOYMENT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Reporting Manager (Hierarchy)
              </label>
              <select
                value={formState.managerId}
                onChange={(e) => setFormState({ ...formState, managerId: e.target.value })}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
              >
                <option value="">None (Top Executive)</option>
                {formManagerOptions.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.id}) — {m.department}
                  </option>
                ))}
              </select>
              {formErrors.managerId && (
                <p className="mt-1 text-xs text-red-600">{formErrors.managerId}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Location *
              </label>
              <input
                type="text"
                value={formState.location}
                onChange={(e) => setFormState({ ...formState, location: e.target.value })}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
              />
              {formErrors.location && (
                <p className="mt-1 text-xs text-red-600">{formErrors.location}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Mobile (10 digits) *
              </label>
              <input
                type="text"
                value={formState.mobile}
                onChange={(e) => setFormState({ ...formState, mobile: e.target.value })}
                placeholder="9876543210"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
              />
              {formErrors.mobile && (
                <p className="mt-1 text-xs text-red-600">{formErrors.mobile}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Email *
              </label>
              <input
                type="email"
                value={formState.email}
                onChange={(e) => setFormState({ ...formState, email: e.target.value })}
                placeholder="name@company.demo"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
              />
              {formErrors.email && (
                <p className="mt-1 text-xs text-red-600">{formErrors.email}</p>
              )}
            </div>
          </div>

          {/* Salary Step on Employee Creation / Edit */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 p-3.5 space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Monthly Basic Salary (Rs) *
              </label>
              {isEditing && monthLocked ? (
                <Badge tone="amber">Payroll {state.month} Locked</Badge>
              ) : (
                <span className="text-[11px] text-[#0F8B8D] dark:text-teal-300 font-medium">
                  Est. Gross:{' '}
                  {formatCurrency(
                    Math.round((Number(formState.basic) || 0) * 1.65) + 1600
                  )}
                </span>
              )}
            </div>
            <input
              type="number"
              min={5000}
              step={500}
              disabled={isEditing && monthLocked}
              value={formState.basic}
              onChange={(e) => setFormState({ ...formState, basic: e.target.value })}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
            />
            {formErrors.basic && <p className="text-xs text-red-600">{formErrors.basic}</p>}
          </div>

          {(formState.status === 'Notice Period' || formState.status === 'Exited') && (
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Last Working Day {formState.status === 'Exited' ? '*' : ''}
              </label>
              <input
                type="date"
                value={formState.lastWorkingDay || ''}
                onChange={(e) => setFormState({ ...formState, lastWorkingDay: e.target.value })}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
              />
              {formErrors.lastWorkingDay && (
                <p className="mt-1 text-xs text-red-600">{formErrors.lastWorkingDay}</p>
              )}
            </div>
          )}
        </form>
      </Drawer>
    </div>
  );
}
