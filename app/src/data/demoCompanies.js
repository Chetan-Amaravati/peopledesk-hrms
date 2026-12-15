import seedData from './seed.json';
import { getMonthDays } from '../lib/attendance.js';

export const TODAY_ISO = '2026-12-14';
export const TODAY_MONTH = '2026-12';
export const TODAY_DAY_INDEX = 13; // 14-Dec-2026 (0-based index)

function buildDeterministicMonthAttendance(monthStr, empIndex, joiningDate, lastWorkingDay, cutoffDay = 31) {
  const days = getMonthDays(monthStr);
  return days.map((d, idx) => {
    if (joiningDate && d.iso < joiningDate) return 'NJ';
    if (lastWorkingDay && d.iso > lastWorkingDay) return 'NJ';
    if (d.isSunday) return 'WO';
    if (idx + 1 > cutoffDay) return ''; // Upcoming days in active month

    // Deterministic minor variations across 40 employees so dashboards & flags look realistic
    const seedVal = (empIndex * 17 + (idx + 1) * 7 + Number(monthStr.slice(-2)) * 3) % 43;
    if (seedVal === 4 && idx > 2) return 'A';
    if (seedVal === 9 || seedVal === 23) return 'LP';
    if (seedVal === 15 && idx > 4) return 'CL';
    return 'P';
  });
}

// Preserve exact November 2026 codes for EMP001-EMP010 from seed.json
const SEED_EMP_MAP = new Map(seedData.employees.map((e) => [e.id, e]));

const NEXACORE_HIERARCHY_EXTRA = [
  // Level 1: CEO
  { id: 'EMP011', name: 'Vikramaditya Nair', designation: 'Chief Executive Officer', department: 'Executive', level: 1, role: 'ceo', managerId: null, manager: '-', joiningDate: '2018-04-01', employmentType: 'Full-time', location: 'Bengaluru', mobile: '+91 90000 00011', email: 'ceo@nexacore.demo', status: 'Active', birthday: '1980-12-18', basic: 120000 },
  // Level 2: Department Heads
  { id: 'EMP012', name: 'Sunita Verma', designation: 'VP - Human Resources', department: 'HR', level: 2, role: 'hr_admin', managerId: 'EMP011', manager: 'Vikramaditya Nair', joiningDate: '2019-02-11', employmentType: 'Full-time', location: 'Bengaluru', mobile: '+91 90000 00012', email: 'hr@nexacore.demo', status: 'Active', birthday: '1985-12-14', basic: 75000 },
  { id: 'EMP013', name: 'Alok Jain', designation: 'VP - Finance', department: 'Finance', level: 2, role: 'manager', managerId: 'EMP011', manager: 'Vikramaditya Nair', joiningDate: '2019-06-03', employmentType: 'Full-time', location: 'Bengaluru', mobile: '+91 90000 00013', email: 'alok.jain@nexacore.demo', status: 'Active', birthday: '1983-08-22', basic: 80000 },
  { id: 'EMP014', name: 'Neha Kapoor', designation: 'VP - Engineering & IT', department: 'IT', level: 2, role: 'manager', managerId: 'EMP011', manager: 'Vikramaditya Nair', joiningDate: '2018-11-19', employmentType: 'Full-time', location: 'Bengaluru', mobile: '+91 90000 00014', email: 'neha.kapoor@nexacore.demo', status: 'Active', birthday: '1986-04-09', basic: 85000 },
  { id: 'EMP015', name: 'Rajesh Pillai', designation: 'VP - Sales', department: 'Sales', level: 2, role: 'manager', managerId: 'EMP011', manager: 'Vikramaditya Nair', joiningDate: '2019-01-14', employmentType: 'Full-time', location: 'Bengaluru', mobile: '+91 90000 00015', email: 'rajesh.pillai@nexacore.demo', status: 'Active', birthday: '1984-09-12', basic: 78000 },
  { id: 'EMP016', name: 'Deepak Joshi', designation: 'VP - Operations', department: 'Operations', level: 2, role: 'manager', managerId: 'EMP011', manager: 'Vikramaditya Nair', joiningDate: '2020-03-02', employmentType: 'Full-time', location: 'Bengaluru', mobile: '+91 90000 00016', email: 'deepak.joshi@nexacore.demo', status: 'Active', birthday: '1985-05-30', basic: 72000 },
  // Level 3: Managers
  { id: 'EMP017', name: 'Kavita Deshmukh', designation: 'Talent Acquisition Lead', department: 'HR', level: 3, role: 'manager', managerId: 'EMP012', manager: 'Sunita Verma', joiningDate: '2021-08-16', employmentType: 'Full-time', location: 'Bengaluru', mobile: '+91 90000 00017', email: 'kavita.d@nexacore.demo', status: 'Active', birthday: '1990-02-19', basic: 36000 },
  { id: 'EMP018', name: 'Siddharth Rao', designation: 'Tax & Compliance Manager', department: 'Finance', level: 3, role: 'manager', managerId: 'EMP013', manager: 'Alok Jain', joiningDate: '2022-01-10', employmentType: 'Full-time', location: 'Bengaluru', mobile: '+91 90000 00018', email: 'siddharth.r@nexacore.demo', status: 'Active', birthday: '1991-07-04', basic: 38000 },
  { id: 'EMP019', name: 'Kiran Kulkarni', designation: 'Engineering Manager', department: 'IT', level: 3, role: 'manager', managerId: 'EMP014', manager: 'Neha Kapoor', joiningDate: '2020-12-14', employmentType: 'Full-time', location: 'Bengaluru', mobile: '+91 90000 00019', email: 'kiran.k@nexacore.demo', status: 'Active', birthday: '1989-11-11', basic: 56000 },
  { id: 'EMP020', name: 'Tanvi Menon', designation: 'Enterprise Sales Lead', department: 'Sales', level: 3, role: 'manager', managerId: 'EMP015', manager: 'Rajesh Pillai', joiningDate: '2021-10-04', employmentType: 'Full-time', location: 'Hyderabad', mobile: '+91 90000 00020', email: 'tanvi.m@nexacore.demo', status: 'Active', birthday: '1991-03-27', basic: 42000 },
  { id: 'EMP021', name: 'Raghavendra Rao', designation: 'Logistics Manager', department: 'Operations', level: 3, role: 'manager', managerId: 'EMP016', manager: 'Deepak Joshi', joiningDate: '2021-12-15', employmentType: 'Full-time', location: 'Bengaluru', mobile: '+91 90000 00021', email: 'raghavendra@nexacore.demo', status: 'Active', birthday: '1988-06-15', basic: 35000 },
  // Level 4: Individual Contributors (EMP022 - EMP040)
  { id: 'EMP022', name: 'Nandini Iyer', designation: 'HR Generalist', department: 'HR', level: 4, role: 'employee', managerId: 'EMP017', manager: 'Kavita Deshmukh', joiningDate: '2023-05-08', employmentType: 'Full-time', location: 'Bengaluru', mobile: '+91 90000 00022', email: 'nandini.i@nexacore.demo', status: 'Active', birthday: '1995-01-23', basic: 18000 },
  { id: 'EMP023', name: 'Harish Bhat', designation: 'Recruiter', department: 'HR', level: 4, role: 'employee', managerId: 'EMP017', manager: 'Kavita Deshmukh', joiningDate: '2024-07-01', employmentType: 'Full-time', location: 'Bengaluru', mobile: '+91 90000 00023', email: 'harish.b@nexacore.demo', status: 'Active', birthday: '1996-10-12', basic: 15000 },
  { id: 'EMP024', name: 'Shreya Chatterjee', designation: 'Senior Accountant', department: 'Finance', level: 4, role: 'employee', managerId: 'EMP003', manager: 'Rohan Mehta', joiningDate: '2022-09-12', employmentType: 'Full-time', location: 'Bengaluru', mobile: '+91 90000 00024', email: 'shreya.c@nexacore.demo', status: 'Active', birthday: '1993-08-05', basic: 22000 },
  { id: 'EMP025', name: 'Varun Malhotra', designation: 'Billing Analyst', department: 'Finance', level: 4, role: 'employee', managerId: 'EMP018', manager: 'Siddharth Rao', joiningDate: '2024-02-19', employmentType: 'Full-time', location: 'Bengaluru', mobile: '+91 90000 00025', email: 'varun.m@nexacore.demo', status: 'Active', birthday: '1996-04-17', basic: 17000 },
  { id: 'EMP026', name: 'Aditya Verma', designation: 'Frontend Engineer', department: 'IT', level: 4, role: 'employee', managerId: 'EMP005', manager: 'Arjun Reddy', joiningDate: '2022-11-21', employmentType: 'Full-time', location: 'Bengaluru', mobile: '+91 90000 00026', email: 'aditya.v@nexacore.demo', status: 'Active', birthday: '1995-12-20', basic: 30000 },
  { id: 'EMP027', name: 'Snehal Joshi', designation: 'Backend Engineer', department: 'IT', level: 4, role: 'employee', managerId: 'EMP005', manager: 'Arjun Reddy', joiningDate: '2023-03-06', employmentType: 'Full-time', location: 'Bengaluru', mobile: '+91 90000 00027', email: 'snehal.j@nexacore.demo', status: 'Active', birthday: '1994-09-29', basic: 32000 },
  { id: 'EMP028', name: 'Nitin Sharma', designation: 'QA Automation Engineer', department: 'IT', level: 4, role: 'employee', managerId: 'EMP005', manager: 'Arjun Reddy', joiningDate: '2024-01-15', employmentType: 'Full-time', location: 'Bengaluru', mobile: '+91 90000 00028', email: 'nitin.s@nexacore.demo', status: 'Active', birthday: '1997-02-08', basic: 24000 },
  { id: 'EMP029', name: 'Pooja Hegde', designation: 'UI/UX Designer', department: 'IT', level: 4, role: 'employee', managerId: 'EMP005', manager: 'Arjun Reddy', joiningDate: '2023-07-17', employmentType: 'Full-time', location: 'Bengaluru', mobile: '+91 90000 00029', email: 'pooja.h@nexacore.demo', status: 'Active', birthday: '1996-06-03', basic: 26000 },
  { id: 'EMP030', name: 'Manoj Tiwari', designation: 'DevOps Engineer', department: 'IT', level: 4, role: 'employee', managerId: 'EMP019', manager: 'Kiran Kulkarni', joiningDate: '2022-04-11', employmentType: 'Full-time', location: 'Bengaluru', mobile: '+91 90000 00030', email: 'manoj.t@nexacore.demo', status: 'Active', birthday: '1992-11-18', basic: 34000 },
  { id: 'EMP031', name: 'Ritu Bansal', designation: 'Cloud SRE', department: 'IT', level: 4, role: 'employee', managerId: 'EMP019', manager: 'Kiran Kulkarni', joiningDate: '2023-09-04', employmentType: 'Full-time', location: 'Hyderabad', mobile: '+91 90000 00031', email: 'ritu.b@nexacore.demo', status: 'Active', birthday: '1994-05-14', basic: 29000 },
  { id: 'EMP032', name: 'Saurabh Mishra', designation: 'Data Analyst', department: 'IT', level: 4, role: 'employee', managerId: 'EMP019', manager: 'Kiran Kulkarni', joiningDate: '2024-05-20', employmentType: 'Full-time', location: 'Bengaluru', mobile: '+91 90000 00032', email: 'saurabh.m@nexacore.demo', status: 'Active', birthday: '1997-07-22', basic: 21000 },
  { id: 'EMP033', name: 'Aarti Sinha', designation: 'Inside Sales Specialist', department: 'Sales', level: 4, role: 'employee', managerId: 'EMP007', manager: 'Imran Khan', joiningDate: '2023-11-06', employmentType: 'Full-time', location: 'Bengaluru', mobile: '+91 90000 00033', email: 'aarti.s@nexacore.demo', status: 'Active', birthday: '1996-03-10', basic: 14000 },
  { id: 'EMP034', name: 'Gaurav Khanna', designation: 'Key Account Executive', department: 'Sales', level: 4, role: 'employee', managerId: 'EMP020', manager: 'Tanvi Menon', joiningDate: '2022-08-01', employmentType: 'Full-time', location: 'Hyderabad', mobile: '+91 90000 00034', email: 'gaurav.k@nexacore.demo', status: 'Active', birthday: '1993-12-16', basic: 19000 },
  { id: 'EMP035', name: 'Lakshmi Narayanan', designation: 'Business Development Rep', department: 'Sales', level: 4, role: 'employee', managerId: 'EMP020', manager: 'Tanvi Menon', joiningDate: '2024-09-02', employmentType: 'Full-time', location: 'Hyderabad', mobile: '+91 90000 00035', email: 'lakshmi.n@nexacore.demo', status: 'Active', birthday: '1998-01-19', basic: 11000 },
  { id: 'EMP036', name: 'Deepika Chauhan', designation: 'Customer Success Lead', department: 'Sales', level: 4, role: 'employee', managerId: 'EMP020', manager: 'Tanvi Menon', joiningDate: '2023-02-13', employmentType: 'Full-time', location: 'Bengaluru', mobile: '+91 90000 00036', email: 'deepika.c@nexacore.demo', status: 'Active', birthday: '1995-08-27', basic: 20000 },
  { id: 'EMP037', name: 'Tarun Aggarwal', designation: 'Dispatch Executive', department: 'Operations', level: 4, role: 'employee', managerId: 'EMP021', manager: 'Raghavendra Rao', joiningDate: '2023-06-12', employmentType: 'Full-time', location: 'Bengaluru', mobile: '+91 90000 00037', email: 'tarun.a@nexacore.demo', status: 'Active', birthday: '1995-10-02', basic: 12000 },
  { id: 'EMP038', name: 'Bhavna Patel', designation: 'Inventory Specialist', department: 'Operations', level: 4, role: 'employee', managerId: 'EMP021', manager: 'Raghavendra Rao', joiningDate: '2024-03-18', employmentType: 'Full-time', location: 'Bengaluru', mobile: '+91 90000 00038', email: 'bhavna.p@nexacore.demo', status: 'Active', birthday: '1997-04-25', basic: 11500 },
  { id: 'EMP039', name: 'Prashant Kulkarni', designation: 'Facilities Executive', department: 'Operations', level: 4, role: 'employee', managerId: 'EMP021', manager: 'Raghavendra Rao', joiningDate: '2022-12-14', employmentType: 'Full-time', location: 'Bengaluru', mobile: '+91 90000 00039', email: 'prashant.k@nexacore.demo', status: 'Active', birthday: '1991-09-07', basic: 13000 },
  { id: 'EMP040', name: 'Zoya Siddiqui', designation: 'Operations Analyst', department: 'Operations', level: 4, role: 'employee', managerId: 'EMP021', manager: 'Raghavendra Rao', joiningDate: '2024-08-05', employmentType: 'Contract', location: 'Bengaluru', mobile: '+91 90000 00040', email: 'zoya.s@nexacore.demo', status: 'Active', birthday: '1996-11-30', basic: 16000 },
];

const CORE_META = {
  EMP001: { level: 3, role: 'hr_admin', managerId: 'EMP012', birthday: '1992-05-18' },
  EMP002: { level: 4, role: 'employee', managerId: 'EMP001', birthday: '1996-08-14' },
  EMP003: { level: 3, role: 'manager', managerId: 'EMP013', birthday: '1989-03-21' },
  EMP004: { level: 4, role: 'employee', managerId: 'EMP003', birthday: '1997-11-02' },
  EMP005: { level: 3, role: 'manager', managerId: 'EMP014', birthday: '1990-07-11' },
  EMP006: { level: 4, role: 'employee', managerId: 'EMP005', birthday: '1995-12-19' },
  EMP007: { level: 3, role: 'manager', managerId: 'EMP015', birthday: '1988-01-25' },
  EMP008: { level: 4, role: 'employee', managerId: 'EMP007', birthday: '1996-06-14' },
  EMP009: { level: 3, role: 'manager', managerId: 'EMP016', birthday: '1991-04-09' },
  EMP010: { level: 4, role: 'employee', managerId: 'EMP009', birthday: '1997-09-28' },
};

function makeSalaryFromBasic(basic, otherDeduction = 0) {
  return {
    basic,
    hra: Math.round(basic * 0.4),
    conveyance: 1600,
    special: Math.round(basic * 0.25),
    otherDeduction,
  };
}

function enrichEmployee(emp, idx) {
  return {
    ...emp,
    shiftId: emp.department === 'Operations' ? 'SH-OPS' : 'SH-GEN',
    bankName: idx % 2 === 0 ? 'HDFC Bank' : 'ICICI Bank',
    bankAccount: `5010048829${String(4100 + idx).padStart(4, '0')}`,
    pan: `ABCDE${String(1200 + idx).padStart(4, '0')}F`,
    uan: `10098765${String(4300 + idx).padStart(4, '0')}`,
  };
}

function buildNexaCoreCompany() {
  const coreEmployees = seedData.employees.map((emp, idx) =>
    enrichEmployee(
      {
        ...emp,
        ...CORE_META[emp.id],
      },
      idx + 1
    )
  );

  const extraEmployees = NEXACORE_HIERARCHY_EXTRA.map((emp, idx) => {
    const { basic: _b, ...rest } = emp;
    return enrichEmployee(rest, idx + 11);
  });

  const allEmployees = [...coreEmployees, ...extraEmployees];

  // Build 3-month attendance maps (2026-10, 2026-11, 2026-12)
  const attendance202610 = {};
  const attendance202611 = { ...seedData.attendance };
  const attendance202612 = {};

  allEmployees.forEach((emp, idx) => {
    attendance202610[emp.id] = buildDeterministicMonthAttendance(
      '2026-10',
      idx + 1,
      emp.joiningDate,
      emp.lastWorkingDay,
      31
    );

    if (!attendance202611[emp.id]) {
      attendance202611[emp.id] = buildDeterministicMonthAttendance(
        '2026-11',
        idx + 1,
        emp.joiningDate,
        emp.lastWorkingDay,
        30
      );
    }

    // Dec 2026 populated up to day 14 (TODAY_ISO = 2026-12-14)
    const decRow = buildDeterministicMonthAttendance(
      '2026-12',
      idx + 1,
      emp.joiningDate,
      emp.lastWorkingDay,
      14
    );
    // Keep Karthik (EMP008) unchecked on Dec 14 so Employee Home demo Check-In is active!
    if (emp.id === 'EMP008') {
      decRow[TODAY_DAY_INDEX] = '';
    }
    attendance202612[emp.id] = decRow;
  });

  // Live punches for Today (2026-12-14)
  const punchesByDate = {
    [TODAY_ISO]: {},
  };
  allEmployees.forEach((emp, idx) => {
    if (emp.status === 'Exited' || (emp.lastWorkingDay && emp.lastWorkingDay < TODAY_ISO)) return;
    if (emp.id === 'EMP008') return; // Ready for live Check-In demo

    const todayCode = attendance202612[emp.id]?.[TODAY_DAY_INDEX];
    if (todayCode === 'P' || todayCode === 'LP') {
      const checkInTime = todayCode === 'LP' ? `09:${46 + (idx % 12)}` : `09:${String(12 + (idx % 18)).padStart(2, '0')}`;
      punchesByDate[TODAY_ISO][emp.id] = {
        empId: emp.id,
        date: TODAY_ISO,
        checkInAt: `${TODAY_ISO}T${checkInTime}:00`,
        checkOutAt: null,
        isLate: todayCode === 'LP',
        workedHours: 0,
        breaks: [],
        locationNote: emp.location,
      };
    }
  });

  // Salary structures for all 40 employees (preserving EMP001, EMP004, EMP005, EMP008, EMP010)
  const salaryStructures = { ...seedData.salaryStructures };
  for (const emp of allEmployees) {
    if (salaryStructures[emp.id]) continue;
    const extra = NEXACORE_HIERARCHY_EXTRA.find((x) => x.id === emp.id);
    if (extra?.basic) {
      salaryStructures[emp.id] = makeSalaryFromBasic(extra.basic, 0);
    } else {
      const fallbackBasics = {
        EMP002: 17000,
        EMP003: 32000,
        EMP006: 26000,
        EMP007: 34000,
        EMP009: 21000,
      };
      salaryStructures[emp.id] = makeSalaryFromBasic(fallbackBasics[emp.id] || 18000, 0);
    }
  }

  // Leaves across Oct, Nov (seed.json preserved), and Dec 2026
  const leaves = [
    ...seedData.leaves,
    { id: 'L009', empId: 'EMP006', type: 'SL', from: '2026-12-14', to: '2026-12-15', days: 2, isHalfDay: false, status: 'Pending_Manager', reason: 'Seasonal flu recovery', managerApprovedBy: null },
    { id: 'L010', empId: 'EMP026', type: 'CL', from: '2026-12-21', to: '2026-12-22', days: 2, isHalfDay: false, status: 'Pending_Manager', reason: 'Family function out of station', managerApprovedBy: null },
    { id: 'L011', empId: 'EMP024', type: 'EL', from: '2026-12-28', to: '2026-12-30', days: 3, isHalfDay: false, status: 'Pending_HR', reason: 'Year-end travel', managerApprovedBy: 'EMP003' },
    { id: 'L012', empId: 'EMP017', type: 'CL', from: '2026-12-18', to: '2026-12-18', days: 0.5, isHalfDay: true, status: 'Approved', reason: 'Bank KYC appointment (half day)', managerApprovedBy: 'EMP012' },
    { id: 'L013', empId: 'EMP008', type: 'CL', from: '2026-12-24', to: '2026-12-24', days: 1, isHalfDay: false, status: 'Approved', reason: 'Christmas eve travel', managerApprovedBy: 'EMP007' },
    { id: 'L014', empId: 'EMP005', type: 'EL', from: '2026-10-12', to: '2026-10-14', days: 3, isHalfDay: false, status: 'Approved', reason: 'Personal trip', managerApprovedBy: 'EMP014' },
  ];

  // Mark L009 / L013 on Dec attendance where already Approved
  if (attendance202612.EMP006) attendance202612.EMP006[TODAY_DAY_INDEX] = 'SL';

  const regularizations = [
    {
      id: 'REG-101',
      empId: 'EMP027',
      name: 'Snehal Joshi',
      department: 'IT',
      day: 11,
      isoDate: '2026-12-11',
      currentCode: 'LP',
      proposedCode: 'P',
      reason: 'Client deployment call started from home at 09:00 AM',
      status: 'Pending',
    },
    {
      id: 'REG-102',
      empId: 'EMP033',
      name: 'Aarti Sinha',
      department: 'Sales',
      day: 9,
      isoDate: '2026-12-09',
      currentCode: 'A',
      proposedCode: 'P',
      reason: 'On-site prospect demo in Electronic City; biometric missed',
      status: 'Pending',
    },
  ];

  const holidays = [
    { id: 'HOL-1', date: '2026-10-02', name: 'Gandhi Jayanti', location: 'All Locations', type: 'National' },
    { id: 'HOL-2', date: '2026-10-20', name: 'Dussehra / Vijayadashami', location: 'All Locations', type: 'Festival' },
    { id: 'HOL-3', date: '2026-11-08', name: 'Diwali', location: 'All Locations', type: 'Festival' },
    { id: 'HOL-4', date: '2026-12-25', name: 'Christmas Day', location: 'All Locations', type: 'National' },
  ];

  const announcements = [
    {
      id: 'ANN-1',
      title: 'December 2026 Payroll Cut-Off & Tax Proof Window',
      body: 'Please submit all leave regularizations and attendance corrections by 26-Dec-2026 before monthly payroll processing.',
      department: 'All',
      author: 'Sunita Verma (VP - HR)',
      createdAt: '2026-12-12T10:30:00Z',
      pinned: true,
    },
    {
      id: 'ANN-2',
      title: 'Christmas Holiday Notice — 25-Dec-2026',
      body: 'All NexaCore offices (Bengaluru & Hyderabad) will remain closed on Friday, 25-Dec-2026 for Christmas Day.',
      department: 'All',
      author: 'Sunita Verma (VP - HR)',
      createdAt: '2026-12-10T09:00:00Z',
      pinned: false,
    },
    {
      id: 'ANN-3',
      title: 'Q4 Engineering Townhall & Security Refresher',
      body: 'All IT & Engineering teams meet Thursday 4:00 PM in Auditorium B. Attendance is mandatory.',
      department: 'IT',
      author: 'Neha Kapoor (VP - Engineering)',
      createdAt: '2026-12-13T15:15:00Z',
      pinned: false,
    },
  ];

  const notifications = [
    { id: 'NOTIF-1', targetRole: 'manager', targetEmpId: 'EMP005', title: 'Leave approval waiting', detail: 'Priya Nair (EMP006) applied for 2 days SL (14–15 Dec).', time: '2026-12-14T08:45:00Z', read: false, route: '/leave' },
    { id: 'NOTIF-2', targetRole: 'manager', targetEmpId: 'EMP005', title: 'Regularization pending', detail: 'Snehal Joshi (EMP027) requested regularization for 11-Dec-2026.', time: '2026-12-14T09:05:00Z', read: false, route: '/attendance' },
    { id: 'NOTIF-3', targetRole: 'hr_admin', targetEmpId: 'EMP012', title: 'HR leave approval needed', detail: 'Shreya Chatterjee (EMP024) EL request approved by manager, awaiting HR.', time: '2026-12-13T16:20:00Z', read: false, route: '/leave' },
    { id: 'NOTIF-4', targetRole: 'employee', targetEmpId: 'EMP008', title: 'Payslip ready for review', detail: 'Your November 2026 salary statement (Rs 15,887) is available.', time: '2026-12-01T11:00:00Z', read: false, route: '/payroll' },
  ];

  const recruitment = [
    { id: 'CAN-1', name: 'Siddhi Kulkarni', role: 'Senior React Developer', department: 'IT', stage: 'Interview', experience: '5 yrs', source: 'Referral', updatedAt: '2026-12-13' },
    { id: 'CAN-2', name: 'Rohan Deshpande', role: 'Payroll Executive', department: 'Finance', stage: 'Offer', experience: '3 yrs', source: 'LinkedIn', updatedAt: '2026-12-12' },
    { id: 'CAN-3', name: 'Meghna Nair', role: 'Inside Sales Lead', department: 'Sales', stage: 'Screening', experience: '4 yrs', source: 'Naukri', updatedAt: '2026-12-14' },
    { id: 'CAN-4', name: 'Arvind Swamy', role: 'DevOps Specialist', department: 'IT', stage: 'Applied', experience: '4 yrs', source: 'Career Page', updatedAt: '2026-12-14' },
  ];

  const performanceGoals = [
    { id: 'GOAL-1', empId: 'EMP008', title: 'Achieve Q4 Enterprise Demo Conversion >= 22%', progress: 78, rating: 4.2, cycle: 'Q4 2026', reviewer: 'Imran Khan' },
    { id: 'GOAL-2', empId: 'EMP006', title: 'Reduce API p95 latency under 180ms across HRMS', progress: 90, rating: 4.5, cycle: 'Q4 2026', reviewer: 'Arjun Reddy' },
    { id: 'GOAL-3', empId: 'EMP026', title: 'Deliver Org Chart & Calendar UI components', progress: 85, rating: 4.3, cycle: 'Q4 2026', reviewer: 'Arjun Reddy' },
  ];

  return {
    id: 'comp_nexacore',
    name: 'NexaCore Technologies',
    shortCode: 'NC',
    city: 'Bengaluru, Karnataka',
    tagline: 'Enterprise Cloud & Digital Solutions',
    accentColor: '#0F8B8D',
    secondaryColor: '#1F3A5F',
    activeMonth: '2026-11',
    settings: { ...seedData.settings },
    departments: ['Executive', 'HR', 'Finance', 'IT', 'Sales', 'Operations'],
    shifts: [
      { id: 'SH-GEN', name: 'General Shift', start: '09:30', end: '18:30', graceMins: 15 },
      { id: 'SH-OPS', name: 'Operations Shift', start: '09:00', end: '18:00', graceMins: 15 },
    ],
    employees: allEmployees,
    attendanceByMonth: {
      '2026-10': attendance202610,
      '2026-11': attendance202611,
      '2026-12': attendance202612,
    },
    punchesByDate,
    leaves,
    leaveUsedTillOct: { ...seedData.leaveUsedTillOct },
    holidays,
    salaryStructures,
    payrollRuns: {
      '2026-10': 'Paid',
      '2026-11': 'Draft',
      '2026-12': 'Draft',
    },
    payrollSnapshots: {},
    regularizations,
    onboarding: seedData.onboarding,
    onboardings: {
      [seedData.onboarding.employeeId]: seedData.onboarding,
    },
    exitChecklist: {
      EMP009: {
        employeeId: 'EMP009',
        lastWorkingDay: '2026-11-30',
        reason: 'Resignation - better opportunity',
        items: [
          { task: 'Laptop & charger returned to IT', owner: 'IT Admin', status: 'Done' },
          { task: 'Access badge & email deactivated', owner: 'IT Security', status: 'Done' },
          { task: 'Manager knowledge transfer sign-off', owner: 'Deepak Joshi', status: 'Done' },
          { task: 'Full & final settlement cleared', owner: 'Finance', status: 'Pending' },
        ],
      },
    },
    exitReasons: { ...seedData.exitReasons },
    announcements,
    notifications,
    recruitment,
    performanceGoals,
    auditLog: [
      {
        id: 'AUD-NC-1',
        timestamp: '2026-12-14T09:00:00Z',
        user: 'Sunita Verma (HR Admin)',
        action: 'Workspace Initialized',
        record: 'NexaCore Technologies',
        oldValue: '-',
        newValue: '40 employees · Oct–Dec 2026 loaded',
      },
    ],
  };
}

function buildVeridianCompany() {
  const vrEmployees = [
    { id: 'VR001', name: 'Kavita Rao', designation: 'Chief Executive Officer', department: 'Executive', level: 1, role: 'ceo', managerId: null, manager: '-', joiningDate: '2020-01-15', employmentType: 'Full-time', location: 'Mumbai', mobile: '+91 98200 10001', email: 'ceo@veridian.demo', status: 'Active', lastWorkingDay: null, birthday: '1982-05-11' },
    { id: 'VR002', name: 'Manish Tiwari', designation: 'Head of HR', department: 'HR', level: 2, role: 'hr_admin', managerId: 'VR001', manager: 'Kavita Rao', joiningDate: '2020-06-01', employmentType: 'Full-time', location: 'Mumbai', mobile: '+91 98200 10002', email: 'hr@veridian.demo', status: 'Active', lastWorkingDay: null, birthday: '1988-12-16' },
    { id: 'VR003', name: 'Pooja Kulkarni', designation: 'Store Operations Manager', department: 'Retail Ops', level: 3, role: 'manager', managerId: 'VR001', manager: 'Kavita Rao', joiningDate: '2021-03-10', employmentType: 'Full-time', location: 'Mumbai', mobile: '+91 98200 10003', email: 'manager@veridian.demo', status: 'Active', lastWorkingDay: null, birthday: '1991-09-20' },
    { id: 'VR004', name: 'Rahul Deshmukh', designation: 'Store Executive', department: 'Retail Ops', level: 4, role: 'employee', managerId: 'VR003', manager: 'Pooja Kulkarni', joiningDate: '2023-08-01', employmentType: 'Full-time', location: 'Mumbai', mobile: '+91 98200 10004', email: 'employee@veridian.demo', status: 'Active', lastWorkingDay: null, birthday: '1996-12-14' },
    { id: 'VR005', name: 'Aishwarya Menon', designation: 'Merchandising Lead', department: 'Merchandising', level: 2, role: 'manager', managerId: 'VR001', manager: 'Kavita Rao', joiningDate: '2021-02-01', employmentType: 'Full-time', location: 'Mumbai', mobile: '+91 98200 10005', email: 'aishwarya@veridian.demo', status: 'Active', lastWorkingDay: null, birthday: '1990-07-08' },
    { id: 'VR006', name: 'Sameer Sheikh', designation: 'Visual Merchandiser', department: 'Merchandising', level: 4, role: 'employee', managerId: 'VR005', manager: 'Aishwarya Menon', joiningDate: '2023-11-14', employmentType: 'Full-time', location: 'Pune', mobile: '+91 98200 10006', email: 'sameer@veridian.demo', status: 'Active', lastWorkingDay: null, birthday: '1995-03-19' },
    { id: 'VR007', name: 'Nidhi Shah', designation: 'Finance Controller', department: 'Finance', level: 2, role: 'manager', managerId: 'VR001', manager: 'Kavita Rao', joiningDate: '2020-11-09', employmentType: 'Full-time', location: 'Mumbai', mobile: '+91 98200 10007', email: 'nidhi@veridian.demo', status: 'Active', lastWorkingDay: null, birthday: '1989-10-04' },
    { id: 'VR008', name: 'Omkar Sawant', designation: 'Accounts Executive', department: 'Finance', level: 4, role: 'employee', managerId: 'VR007', manager: 'Nidhi Shah', joiningDate: '2024-04-01', employmentType: 'Full-time', location: 'Mumbai', mobile: '+91 98200 10008', email: 'omkar@veridian.demo', status: 'Active', lastWorkingDay: null, birthday: '1997-01-25' },
    { id: 'VR009', name: 'Riya Chatterjee', designation: 'HR Coordinator', department: 'HR', level: 4, role: 'employee', managerId: 'VR002', manager: 'Manish Tiwari', joiningDate: '2024-06-17', employmentType: 'Full-time', location: 'Mumbai', mobile: '+91 98200 10009', email: 'riya@veridian.demo', status: 'Active', lastWorkingDay: null, birthday: '1998-06-29' },
    { id: 'VR010', name: 'Kabir Malhotra', designation: 'Flagship Store Associate', department: 'Retail Ops', level: 4, role: 'employee', managerId: 'VR003', manager: 'Pooja Kulkarni', joiningDate: '2025-01-06', employmentType: 'Full-time', location: 'Pune', mobile: '+91 98200 10010', email: 'kabir@veridian.demo', status: 'Active', lastWorkingDay: null, birthday: '1998-08-12' },
    { id: 'VR011', name: 'Tanushree Sen', designation: 'E-commerce Associate', department: 'Merchandising', level: 4, role: 'employee', managerId: 'VR005', manager: 'Aishwarya Menon', joiningDate: '2026-11-16', employmentType: 'Full-time', location: 'Mumbai', mobile: '+91 98200 10011', email: 'tanushree@veridian.demo', status: 'Active', lastWorkingDay: null, birthday: '1999-02-02' },
    { id: 'VR012', name: 'Devansh Joshi', designation: 'Store Cashier', department: 'Retail Ops', level: 4, role: 'employee', managerId: 'VR003', manager: 'Pooja Kulkarni', joiningDate: '2023-05-01', employmentType: 'Full-time', location: 'Mumbai', mobile: '+91 98200 10012', email: 'devansh@veridian.demo', status: 'Notice Period', lastWorkingDay: '2026-12-31', birthday: '1996-11-15' },
  ].map((e, i) => enrichEmployee(e, i + 100));

  const att10 = {};
  const att11 = {};
  const att12 = {};
  const salaryStructures = {};
  const punchesToday = {};

  vrEmployees.forEach((emp, idx) => {
    att10[emp.id] = buildDeterministicMonthAttendance('2026-10', idx + 50, emp.joiningDate, emp.lastWorkingDay, 31);
    att11[emp.id] = buildDeterministicMonthAttendance('2026-11', idx + 50, emp.joiningDate, emp.lastWorkingDay, 30);
    att12[emp.id] = buildDeterministicMonthAttendance('2026-12', idx + 50, emp.joiningDate, emp.lastWorkingDay, 14);
    if (emp.id === 'VR004') att12[emp.id][TODAY_DAY_INDEX] = '';

    const base = emp.level === 1 ? 95000 : emp.level === 2 ? 52000 : emp.level === 3 ? 28000 : 14000 + (idx % 4) * 2000;
    salaryStructures[emp.id] = makeSalaryFromBasic(base, 0);

    if (emp.id !== 'VR004' && att12[emp.id][TODAY_DAY_INDEX] === 'P') {
      punchesToday[emp.id] = {
        empId: emp.id,
        date: TODAY_ISO,
        checkInAt: `${TODAY_ISO}T09:${String(15 + idx).padStart(2, '0')}:00`,
        checkOutAt: null,
        isLate: false,
        workedHours: 0,
        breaks: [],
        locationNote: emp.location,
      };
    }
  });

  return {
    id: 'comp_veridian',
    name: 'Veridian Retail Pvt Ltd',
    shortCode: 'VR',
    city: 'Mumbai, Maharashtra',
    tagline: 'Omnichannel Lifestyle & Retail',
    accentColor: '#4F46E5',
    secondaryColor: '#1E293B',
    activeMonth: '2026-11',
    settings: {
      ...seedData.settings,
      professionalTax: 200,
      professionalTaxThreshold: 10000,
    },
    departments: ['Executive', 'HR', 'Retail Ops', 'Merchandising', 'Finance'],
    shifts: [
      { id: 'SH-GEN', name: 'Mumbai HQ Shift', start: '09:30', end: '18:30', graceMins: 15 },
      { id: 'SH-OPS', name: 'Retail Store Shift', start: '10:00', end: '19:00', graceMins: 15 },
    ],
    employees: vrEmployees,
    attendanceByMonth: {
      '2026-10': att10,
      '2026-11': att11,
      '2026-12': att12,
    },
    punchesByDate: { [TODAY_ISO]: punchesToday },
    leaves: [
      { id: 'VR-L001', empId: 'VR006', type: 'CL', from: '2026-12-16', to: '2026-12-17', days: 2, isHalfDay: false, status: 'Pending_Manager', reason: 'Personal travel', managerApprovedBy: null },
      { id: 'VR-L002', empId: 'VR004', type: 'SL', from: '2026-11-18', to: '2026-11-18', days: 1, isHalfDay: false, status: 'Approved', reason: 'Dental checkup', managerApprovedBy: 'VR003' },
    ],
    leaveUsedTillOct: {
      VR004: { CL: 2, SL: 1, EL: 0 },
      VR006: { CL: 3, SL: 0, EL: 2 },
    },
    holidays: [
      { id: 'VR-H1', date: '2026-10-02', name: 'Gandhi Jayanti', location: 'Mumbai & Pune', type: 'National' },
      { id: 'VR-H2', date: '2026-12-25', name: 'Christmas Day', location: 'Mumbai & Pune', type: 'National' },
    ],
    salaryStructures,
    payrollRuns: {
      '2026-10': 'Paid',
      '2026-11': 'Draft',
      '2026-12': 'Draft',
    },
    payrollSnapshots: {},
    regularizations: [],
    onboarding: { ...seedData.onboarding, employeeId: 'VR011' },
    onboardings: {
      VR011: { ...seedData.onboarding, employeeId: 'VR011' },
    },
    exitChecklist: {},
    exitReasons: {},
    announcements: [
      {
        id: 'VR-ANN-1',
        title: 'Veridian Mumbai Retail Holiday Schedule — Dec 2026',
        body: 'Store teams on Christmas duty receive Comp-Off credits automatically.',
        department: 'All',
        author: 'Manish Tiwari (Head of HR)',
        createdAt: '2026-12-11T11:00:00Z',
        pinned: true,
      },
    ],
    notifications: [
      { id: 'VR-N1', targetRole: 'hr_admin', targetEmpId: 'VR002', title: 'Onboarding pending', detail: 'Tanushree Sen (VR011) KYC items awaiting review.', time: '2026-12-14T08:30:00Z', read: false, route: '/onboarding' },
    ],
    recruitment: [
      { id: 'VR-C1', name: 'Pratik Bhosale', role: 'Store Manager', department: 'Retail Ops', stage: 'Interview', experience: '4 yrs', source: 'LinkedIn', updatedAt: '2026-12-13' },
    ],
    performanceGoals: [
      { id: 'VR-G1', empId: 'VR004', title: 'Maintain 99% POS billing accuracy', progress: 92, rating: 4.4, cycle: 'Q4 2026', reviewer: 'Pooja Kulkarni' },
    ],
    auditLog: [
      {
        id: 'AUD-VR-1',
        timestamp: '2026-12-14T09:00:00Z',
        user: 'Manish Tiwari (HR Admin)',
        action: 'Workspace Initialized',
        record: 'Veridian Retail Pvt Ltd',
        oldValue: '-',
        newValue: '12 employees · Mumbai & Pune',
      },
    ],
  };
}

export const DEMO_ACCOUNTS = [
  // Company A: NexaCore Technologies
  { companyId: 'comp_nexacore', companyName: 'NexaCore Technologies', role: 'ceo', roleLabel: 'CEO', empId: 'EMP011', name: 'Vikramaditya Nair', email: 'ceo@nexacore.demo', password: 'demo123' },
  { companyId: 'comp_nexacore', companyName: 'NexaCore Technologies', role: 'hr_admin', roleLabel: 'HR Admin', empId: 'EMP012', name: 'Sunita Verma', email: 'hr@nexacore.demo', password: 'demo123' },
  { companyId: 'comp_nexacore', companyName: 'NexaCore Technologies', role: 'manager', roleLabel: 'Manager', empId: 'EMP005', name: 'Arjun Reddy', email: 'manager@nexacore.demo', password: 'demo123' },
  { companyId: 'comp_nexacore', companyName: 'NexaCore Technologies', role: 'employee', roleLabel: 'Employee', empId: 'EMP008', name: 'Karthik Gowda', email: 'employee@nexacore.demo', password: 'demo123' },
  // Company B: Veridian Retail Pvt Ltd
  { companyId: 'comp_veridian', companyName: 'Veridian Retail Pvt Ltd', role: 'ceo', roleLabel: 'CEO', empId: 'VR001', name: 'Kavita Rao', email: 'ceo@veridian.demo', password: 'demo123' },
  { companyId: 'comp_veridian', companyName: 'Veridian Retail Pvt Ltd', role: 'hr_admin', roleLabel: 'HR Admin', empId: 'VR002', name: 'Manish Tiwari', email: 'hr@veridian.demo', password: 'demo123' },
  { companyId: 'comp_veridian', companyName: 'Veridian Retail Pvt Ltd', role: 'manager', roleLabel: 'Manager', empId: 'VR003', name: 'Pooja Kulkarni', email: 'manager@veridian.demo', password: 'demo123' },
  { companyId: 'comp_veridian', companyName: 'Veridian Retail Pvt Ltd', role: 'employee', roleLabel: 'Employee', empId: 'VR004', name: 'Rahul Deshmukh', email: 'employee@veridian.demo', password: 'demo123' },
];

export function createInitialMultiCompanyState() {
  return {
    version: 2,
    activeCompanyId: 'comp_nexacore',
    session: null, // { email, role, roleLabel, empId, name, companyId, companyName, loginAt }
    companies: {
      comp_nexacore: buildNexaCoreCompany(),
      comp_veridian: buildVeridianCompany(),
    },
  };
}
