import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Search,
  Plus,
  Eye,
  EyeOff,
  Edit2,
  Building2,
  List,
  CheckCircle2,
  Lock,
} from 'lucide-react';
import { useHrms } from '../context/HrmsContext.jsx';
import {
  Badge,
  Button,
  Card,
  Drawer,
  Table,
} from '../components/ui/index.js';
import {
  formatCurrency,
  formatDate,
  formatPercent,
  generateNextEmployeeId,
  maskEmail,
  maskMobile,
  maskSalary,
} from '../lib/formatters.js';
import { summarizeAttendance } from '../lib/attendance.js';
import { calculateLeaveBalances } from '../lib/leave.js';
import { calculateEmployeePayroll } from '../lib/payroll.js';

const DEPARTMENTS = ['HR', 'Finance', 'IT', 'Sales', 'Operations'];
const EMPLOYMENT_TYPES = ['Full-time', 'Contract', 'Intern'];
const STATUS_OPTIONS = ['Active', 'Notice Period', 'Exited'];

const AVATAR_TONES = [
  'bg-[#1F3A5F] text-white',
  'bg-[#0F8B8D] text-white',
  'bg-indigo-600 text-white',
  'bg-amber-600 text-white',
  'bg-emerald-700 text-white',
];

function getInitials(name = '') {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');
}

function getAvatarClass(id = '') {
  const num = parseInt(String(id).replace(/\D/g, ''), 10) || 0;
  return AVATAR_TONES[num % AVATAR_TONES.length];
}

function statusTone(status) {
  if (status === 'Active') return 'green';
  if (status === 'Notice Period') return 'amber';
  return 'grey';
}

function validateEmployeeForm(form) {
  const errors = {};
  if (!form.name?.trim()) errors.name = 'Full name is required';
  if (!form.designation?.trim()) errors.designation = 'Designation is required';
  if (!form.department?.trim()) errors.department = 'Department is required';
  if (!form.joiningDate) errors.joiningDate = 'Joining date is required';
  if (!form.location?.trim()) errors.location = 'Location is required';
  if (!form.manager?.trim()) errors.manager = 'Reporting manager is required';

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

  return errors;
}

const EMPTY_FORM = {
  id: '',
  name: '',
  designation: '',
  department: 'HR',
  joiningDate: '2026-11-01',
  employmentType: 'Full-time',
  location: 'Bengaluru',
  manager: '',
  mobile: '',
  email: '',
  status: 'Active',
  lastWorkingDay: '',
};

export function EmployeesPage() {
  const { state, dispatch, logAudit } = useHrms();
  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [groupedView, setGroupedView] = useState(false);

  const [revealedMap, setRevealedMap] = useState({});
  const [selectedEmpId, setSelectedEmpId] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [formState, setFormState] = useState(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState({});
  const [bannerMessage, setBannerMessage] = useState('');

  useEffect(() => {
    const empParam = searchParams.get('emp');
    if (empParam && state.employees.some((e) => e.id === empParam)) {
      setSelectedEmpId(empParam);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, state.employees, setSearchParams]);

  const departments = useMemo(() => {
    const set = new Set([...DEPARTMENTS, ...state.employees.map((e) => e.department)]);
    return ['All', ...Array.from(set)];
  }, [state.employees]);

  const filteredEmployees = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.employees.filter((emp) => {
      const matchesDept = deptFilter === 'All' || emp.department === deptFilter;
      const matchesStatus = statusFilter === 'All' || emp.status === statusFilter;
      const matchesSearch =
        !q ||
        emp.id.toLowerCase().includes(q) ||
        emp.name.toLowerCase().includes(q) ||
        emp.designation.toLowerCase().includes(q) ||
        emp.department.toLowerCase().includes(q);
      return matchesDept && matchesStatus && matchesSearch;
    });
  }, [state.employees, search, deptFilter, statusFilter]);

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

  const selectedProfileData = useMemo(() => {
    if (!selectedEmployee) return null;
    const att = summarizeAttendance(
      state.attendance[selectedEmployee.id] || [],
      state.settings
    );
    const leaveBal = calculateLeaveBalances(
      selectedEmployee.id,
      state.leaves,
      state.leaveUsedTillOct,
      state.settings
    );
    const salaryStruct = state.salaryStructures[selectedEmployee.id] || null;
    const payroll = salaryStruct
      ? calculateEmployeePayroll(selectedEmployee.id, salaryStruct, att, state.settings)
      : null;

    return { att, leaveBal, salaryStruct, payroll };
  }, [selectedEmployee, state]);

  const handleReveal = (empId, fieldLabel, e) => {
    e?.stopPropagation();
    const key = `${empId}:${fieldLabel}`;
    const alreadyRevealed = !!revealedMap[key];
    setRevealedMap((prev) => ({ ...prev, [key]: !alreadyRevealed }));
    if (!alreadyRevealed) {
      logAudit(
        'Reveal Sensitive Field',
        `${empId} (${fieldLabel})`,
        'Masked',
        'Revealed by HR Admin'
      );
    }
  };

  const openAddDrawer = () => {
    setIsEditing(false);
    setFormState({
      ...EMPTY_FORM,
      id: generateNextEmployeeId(state.employees),
    });
    setFormErrors({});
    setFormOpen(true);
  };

  const openEditDrawer = (emp, e) => {
    e?.stopPropagation();
    setIsEditing(true);
    setFormState({
      ...emp,
      lastWorkingDay: emp.lastWorkingDay || '',
    });
    setFormErrors({});
    setFormOpen(true);
  };

  const handleSaveEmployee = (e) => {
    e.preventDefault();
    const errors = validateEmployeeForm(formState);
    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    const payload = {
      ...formState,
      name: formState.name.trim(),
      designation: formState.designation.trim(),
      location: formState.location.trim(),
      manager: formState.manager.trim(),
      email: formState.email.trim(),
      mobile: formState.mobile.trim(),
      lastWorkingDay: formState.lastWorkingDay || null,
    };

    if (isEditing) {
      dispatch({ type: 'UPDATE_EMPLOYEE', payload });
      setBannerMessage(`Updated employee ${payload.id} (${payload.name}).`);
    } else {
      dispatch({ type: 'ADD_EMPLOYEE', payload });
      setBannerMessage(`Added new employee ${payload.id} (${payload.name}).`);
    }
    setFormOpen(false);
  };

  const columns = [
    {
      key: 'id',
      label: 'Emp ID',
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-[#1F3A5F] bg-slate-100 px-2 py-1 rounded-md">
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
            className={`h-8 w-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0 shadow-xs ${getAvatarClass(
              row.id
            )}`}
          >
            {getInitials(row.name)}
          </div>
          <div className="min-w-0">
            <div className="font-semibold text-slate-900 whitespace-nowrap group-hover:text-[#0F8B8D] transition-colors">
              {row.name}
            </div>
            <div className="text-[11px] text-slate-500 max-w-[145px] truncate" title={row.designation}>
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
      key: 'joiningDate',
      label: 'Joined',
      render: (row) => (
        <span className="text-xs font-medium whitespace-nowrap">{formatDate(row.joiningDate)}</span>
      ),
    },
    {
      key: 'mobile',
      label: 'Mobile',
      render: (row) => {
        const revealed = !!revealedMap[`${row.id}:mobile`];
        return (
          <div className="flex items-center gap-1 whitespace-nowrap">
            <span className="font-mono text-xs text-slate-700">
              {revealed ? row.mobile : maskMobile(row.mobile)}
            </span>
            <button
              type="button"
              onClick={(e) => handleReveal(row.id, 'mobile', e)}
              title={revealed ? 'Hide mobile' : 'Reveal mobile (logged)'}
              className="rounded-md p-1 text-slate-400 hover:bg-teal-50 hover:text-[#0F8B8D] transition-colors cursor-pointer"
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
        const revealed = !!revealedMap[`${row.id}:email`];
        return (
          <div className="flex items-center gap-1 whitespace-nowrap">
            <span className="text-xs text-slate-700 max-w-[140px] truncate" title={revealed ? row.email : maskEmail(row.email)}>
              {revealed ? row.email : maskEmail(row.email)}
            </span>
            <button
              type="button"
              onClick={(e) => handleReveal(row.id, 'email', e)}
              title={revealed ? 'Hide email' : 'Reveal email (logged)'}
              className="rounded-md p-1 text-slate-400 hover:bg-teal-50 hover:text-[#0F8B8D] transition-colors cursor-pointer"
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
          <Button
            variant="ghost"
            size="sm"
            className="px-2"
            title={`Edit ${row.name}`}
            onClick={(e) => openEditDrawer(row, e)}
          >
            <Edit2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      {bannerMessage && (
        <div className="flex items-center justify-between rounded-2xl border border-emerald-200 bg-emerald-50/90 px-4 py-3 text-sm text-emerald-800 shadow-xs">
          <span className="flex items-center gap-2 font-medium">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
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

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search ID, name, designation..."
                aria-label="Search employees"
                className="pl-10 pr-3 py-2 w-64 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white text-sm transition-colors focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
              />
            </div>

            <select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              aria-label="Filter by department"
              className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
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
              className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
            >
              <option value="All">All Statuses</option>
              {STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200/70">
              <button
                type="button"
                onClick={() => setGroupedView(false)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all cursor-pointer ${
                  !groupedView
                    ? 'bg-white text-[#1F3A5F] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <List className="h-3.5 w-3.5" />
                Table
              </button>
              <button
                type="button"
                onClick={() => setGroupedView(true)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all cursor-pointer ${
                  groupedView
                    ? 'bg-white text-[#1F3A5F] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Building2 className="h-3.5 w-3.5" />
                By Dept
              </button>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Badge tone="grey">
              {filteredEmployees.length} of {state.employees.length} shown
            </Badge>
            <Button onClick={openAddDrawer}>
              <Plus className="h-4 w-4" />
              Add Employee
            </Button>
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

      {/* Profile Drawer */}
      <Drawer
        open={!!selectedEmployee}
        onClose={() => setSelectedEmpId(null)}
        title={selectedEmployee ? `${selectedEmployee.name} (${selectedEmployee.id})` : ''}
        subtitle={
          selectedEmployee
            ? `${selectedEmployee.designation} · ${selectedEmployee.department}`
            : ''
        }
        footer={
          selectedEmployee && (
            <>
              <Button
                variant="secondary"
                onClick={(e) => {
                  const emp = selectedEmployee;
                  setSelectedEmpId(null);
                  openEditDrawer(emp, e);
                }}
              >
                <Edit2 className="h-4 w-4" />
                Edit Employee
              </Button>
              <Button onClick={() => setSelectedEmpId(null)}>Close</Button>
            </>
          )
        }
      >
        {selectedEmployee && selectedProfileData && (
          <div className="space-y-6">
            {/* Hero Summary inside Drawer */}
            <div className="flex items-center justify-between rounded-2xl bg-gradient-to-r from-[#1F3A5F] to-[#154A63] p-4 text-white">
              <div className="flex items-center gap-3.5">
                <div className="h-12 w-12 rounded-2xl bg-white/15 flex items-center justify-center text-base font-bold ring-1 ring-white/20">
                  {getInitials(selectedEmployee.name)}
                </div>
                <div>
                  <div className="font-bold text-base">{selectedEmployee.name}</div>
                  <div className="text-xs text-teal-200">
                    {selectedEmployee.designation} · {selectedEmployee.department}
                  </div>
                </div>
              </div>
              <Badge tone={statusTone(selectedEmployee.status)} dot>
                {selectedEmployee.status}
              </Badge>
            </div>

            {/* Personal Details */}
            <section>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
                Personal & Employment Details
              </h3>
              <div className="grid grid-cols-2 gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 text-sm">
                <div>
                  <div className="text-xs text-slate-500">Joining Date</div>
                  <div className="font-semibold text-slate-900">
                    {formatDate(selectedEmployee.joiningDate)}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Employment Type</div>
                  <div className="font-semibold text-slate-900">
                    {selectedEmployee.employmentType}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Reporting Manager</div>
                  <div className="font-semibold text-slate-900">
                    {selectedEmployee.manager}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Location</div>
                  <div className="font-semibold text-slate-900">
                    {selectedEmployee.location}
                  </div>
                </div>
                {selectedEmployee.lastWorkingDay && (
                  <div className="col-span-2 rounded-xl bg-amber-50 border border-amber-200 p-2.5">
                    <div className="text-xs text-amber-700">Last Working Day</div>
                    <div className="font-semibold text-amber-900">
                      {formatDate(selectedEmployee.lastWorkingDay)}
                    </div>
                  </div>
                )}

                <div className="col-span-2 pt-2.5 border-t border-slate-200 flex items-center justify-between">
                  <div>
                    <div className="text-xs text-slate-500 flex items-center gap-1">
                      <Lock className="h-3 w-3" /> Mobile (masked by default)
                    </div>
                    <div className="font-mono text-sm font-medium text-slate-900 mt-0.5">
                      {revealedMap[`${selectedEmployee.id}:mobile`]
                        ? selectedEmployee.mobile
                        : maskMobile(selectedEmployee.mobile)}
                    </div>
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => handleReveal(selectedEmployee.id, 'mobile')}
                  >
                    {revealedMap[`${selectedEmployee.id}:mobile`] ? 'Hide' : 'Reveal'}
                  </Button>
                </div>

                <div className="col-span-2 flex items-center justify-between">
                  <div>
                    <div className="text-xs text-slate-500 flex items-center gap-1">
                      <Lock className="h-3 w-3" /> Email (masked by default)
                    </div>
                    <div className="text-sm font-medium text-slate-900 mt-0.5">
                      {revealedMap[`${selectedEmployee.id}:email`]
                        ? selectedEmployee.email
                        : maskEmail(selectedEmployee.email)}
                    </div>
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => handleReveal(selectedEmployee.id, 'email')}
                  >
                    {revealedMap[`${selectedEmployee.id}:email`] ? 'Hide' : 'Reveal'}
                  </Button>
                </div>
              </div>
            </section>

            {/* Attendance Summary */}
            <section>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
                November 2026 Attendance Summary
              </h3>
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs">
                  <div className="text-xs text-slate-500">Working Days</div>
                  <div className="text-xl font-bold text-slate-900 mt-0.5 tabular-nums">
                    {selectedProfileData.att.workingDays}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs">
                  <div className="text-xs text-slate-500">Present / Late</div>
                  <div className="text-xl font-bold text-slate-900 mt-0.5 tabular-nums">
                    {selectedProfileData.att.present} / {selectedProfileData.att.late}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs">
                  <div className="text-xs text-slate-500">Attendance %</div>
                  <div
                    className={`text-xl font-bold mt-0.5 tabular-nums ${
                      selectedProfileData.att.belowTarget
                        ? 'text-red-600'
                        : 'text-emerald-700'
                    }`}
                  >
                    {formatPercent(selectedProfileData.att.attendancePct)}
                  </div>
                </div>
              </div>
            </section>

            {/* Leave Balances */}
            <section>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
                Leave Balances (After November Usage)
              </h3>
              <div className="grid grid-cols-3 gap-3">
                {['CL', 'SL', 'EL'].map((type) => (
                  <div key={type} className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs">
                    <div className="text-xs text-slate-500">{type} Balance</div>
                    <div className="text-xl font-bold text-slate-900 mt-0.5 tabular-nums">
                      {selectedProfileData.leaveBal.balance[type]} days
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      Used Nov: {selectedProfileData.leaveBal.novUsed[type]}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Salary Details */}
            <section>
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Salary Snapshot
                </h3>
                {selectedProfileData.payroll && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => handleReveal(selectedEmployee.id, 'salary')}
                  >
                    {revealedMap[`${selectedEmployee.id}:salary`] ? 'Hide' : 'Reveal'}
                  </Button>
                )}
              </div>
              {selectedProfileData.payroll ? (
                <div className="rounded-2xl border border-slate-200 p-4 space-y-2.5 text-sm bg-white">
                  <div className="flex justify-between">
                    <span className="text-slate-600">Full-Month Gross</span>
                    <span className="font-semibold text-slate-900 tabular-nums">
                      {revealedMap[`${selectedEmployee.id}:salary`]
                        ? formatCurrency(selectedProfileData.payroll.fullGross)
                        : maskSalary()}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">
                      Earned Gross ({selectedProfileData.payroll.paidDays} paid days)
                    </span>
                    <span className="font-semibold text-slate-900 tabular-nums">
                      {revealedMap[`${selectedEmployee.id}:salary`]
                        ? formatCurrency(selectedProfileData.payroll.earnedGross)
                        : maskSalary()}
                    </span>
                  </div>
                  <div className="flex justify-between pt-2.5 border-t border-slate-100">
                    <span className="font-semibold text-slate-700">Estimated Net Pay</span>
                    <span className="font-bold text-[#0F8B8D] tabular-nums">
                      {revealedMap[`${selectedEmployee.id}:salary`]
                        ? formatCurrency(selectedProfileData.payroll.netPay)
                        : maskSalary()}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-slate-200 p-4 text-xs text-slate-500">
                  Not part of the 5-employee November payroll sample structure.
                </div>
              )}
            </section>
          </div>
        )}
      </Drawer>

      {/* Add / Edit Employee Drawer */}
      <Drawer
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={isEditing ? `Edit Employee (${formState.id})` : `Add Employee (${formState.id})`}
        subtitle="All fields marked * are required. Changes are logged to the Audit Log."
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
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Employee ID
              </label>
              <input
                type="text"
                value={formState.id}
                disabled
                className="w-full rounded-xl border border-slate-200 bg-slate-100 px-3 py-2 text-sm text-slate-600 font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Status *
              </label>
              <select
                value={formState.status}
                onChange={(e) => setFormState({ ...formState, status: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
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
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Full Name *
            </label>
            <input
              type="text"
              value={formState.name}
              onChange={(e) => setFormState({ ...formState, name: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
            />
            {formErrors.name && (
              <p className="mt-1 text-xs text-red-600">{formErrors.name}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Designation *
              </label>
              <input
                type="text"
                value={formState.designation}
                onChange={(e) =>
                  setFormState({ ...formState, designation: e.target.value })
                }
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
              />
              {formErrors.designation && (
                <p className="mt-1 text-xs text-red-600">{formErrors.designation}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Department *
              </label>
              <select
                value={formState.department}
                onChange={(e) =>
                  setFormState({ ...formState, department: e.target.value })
                }
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
              >
                {DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Joining Date *
              </label>
              <input
                type="date"
                value={formState.joiningDate}
                onChange={(e) =>
                  setFormState({ ...formState, joiningDate: e.target.value })
                }
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
              />
              {formErrors.joiningDate && (
                <p className="mt-1 text-xs text-red-600">{formErrors.joiningDate}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Employment Type
              </label>
              <select
                value={formState.employmentType}
                onChange={(e) =>
                  setFormState({ ...formState, employmentType: e.target.value })
                }
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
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
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Reporting Manager *
              </label>
              <input
                type="text"
                value={formState.manager}
                onChange={(e) => setFormState({ ...formState, manager: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
              />
              {formErrors.manager && (
                <p className="mt-1 text-xs text-red-600">{formErrors.manager}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Location *
              </label>
              <input
                type="text"
                value={formState.location}
                onChange={(e) => setFormState({ ...formState, location: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
              />
              {formErrors.location && (
                <p className="mt-1 text-xs text-red-600">{formErrors.location}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Mobile (10 digits) *
              </label>
              <input
                type="text"
                value={formState.mobile}
                onChange={(e) => setFormState({ ...formState, mobile: e.target.value })}
                placeholder="9876543210"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
              />
              {formErrors.mobile && (
                <p className="mt-1 text-xs text-red-600">{formErrors.mobile}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Email *
              </label>
              <input
                type="email"
                value={formState.email}
                onChange={(e) => setFormState({ ...formState, email: e.target.value })}
                placeholder="name@example.com"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
              />
              {formErrors.email && (
                <p className="mt-1 text-xs text-red-600">{formErrors.email}</p>
              )}
            </div>
          </div>

          {(formState.status === 'Notice Period' || formState.status === 'Exited') && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Last Working Day {formState.status === 'Exited' ? '*' : ''}
              </label>
              <input
                type="date"
                value={formState.lastWorkingDay || ''}
                onChange={(e) =>
                  setFormState({ ...formState, lastWorkingDay: e.target.value })
                }
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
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
