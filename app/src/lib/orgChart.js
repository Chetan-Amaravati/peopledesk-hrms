/**
 * Pure M2 helpers for:
 *  - Interactive Org Chart tidy-tree layout, search highlighting, and branch collapse
 *  - Employee bulk CSV / Excel parsing, row-by-row validation preview, and master export
 *  - Per-employee KYC document derivation synced with Onboarding records
 */
import { formatDate, generateCompanyEmployeeId } from './formatters.js';

export const DEPT_COLOR_MAP = {
  Executive: '#1F3A5F',
  HR: '#0F8B8D',
  Finance: '#D97706',
  IT: '#4F46E5',
  Sales: '#059669',
  Operations: '#7C3AED',
  'Retail Ops': '#4F46E5',
  Merchandising: '#059669',
};

const FALLBACK_COLORS = ['#0F8B8D', '#2563EB', '#D97706', '#059669', '#7C3AED', '#DB2777'];

export function getDepartmentAccent(department = '') {
  if (DEPT_COLOR_MAP[department]) return DEPT_COLOR_MAP[department];
  let hash = 0;
  for (let i = 0; i < department.length; i += 1) {
    hash = (hash * 31 + department.charCodeAt(i)) | 0;
  }
  return FALLBACK_COLORS[Math.abs(hash) % FALLBACK_COLORS.length];
}

/**
 * Returns real onboarding documents if tracked for this employee, or standard KYC records
 * reflective of their employment state.
 */
export function getEmployeeDocumentsList(emp, onboardings = {}, fallbackOnboarding = null) {
  if (!emp) return [];
  if (onboardings?.[emp.id]?.documents) {
    return onboardings[emp.id].documents.map((doc, idx) => ({ ...doc, index: idx, tracked: true }));
  }
  if (fallbackOnboarding?.employeeId === emp.id && fallbackOnboarding.documents) {
    return fallbackOnboarding.documents.map((doc, idx) => ({ ...doc, index: idx, tracked: true }));
  }

  const defaultStatus = emp.status === 'Active' ? 'Verified' : emp.status === 'Notice Period' ? 'Verified' : 'Received';
  return [
    { item: 'Signed Offer & Appointment Letter', category: 'Employment', status: 'Verified', owner: 'HR Admin', date: emp.joiningDate, tracked: false },
    { item: 'Aadhaar Card (Identity & Address)', category: 'KYC', status: defaultStatus, owner: 'HR Ops', date: emp.joiningDate, tracked: false },
    { item: `PAN Card (${emp.pan ? `${emp.pan.slice(0, 2)}xxxxx${emp.pan.slice(-3)}` : 'Tax ID'})`, category: 'Statutory', status: defaultStatus, owner: 'Payroll', date: emp.joiningDate, tracked: false },
    { item: `Bank Mandate (${emp.bankName || 'Salary Bank'})`, category: 'Payroll', status: defaultStatus, owner: 'Finance', date: emp.joiningDate, tracked: false },
    { item: 'NDA & InfoSec Policy Acknowledgement', category: 'Compliance', status: 'Verified', owner: 'IT Security', date: emp.joiningDate, tracked: false },
  ];
}

const NODE_WIDTH = 246;
const HORIZONTAL_GAP = 28;
const LEVEL_HEIGHT = 172;

/**
 * Builds clean React Flow nodes & smooth hierarchy edges from `managerId` without card overlap.
 * Active + Notice Period seats are rendered cleanly in a top-down tree rooted at the CEO / top manager.
 */
export function buildOrgHierarchyGraph(
  employees = [],
  { collapsedIds = [], searchQuery = '', deptFilter = 'All', showExited = false } = {}
) {
  const collapsedSet = collapsedIds instanceof Set ? collapsedIds : new Set(collapsedIds);
  const visiblePool = showExited
    ? employees
    : employees.filter((e) => e.status !== 'Exited');

  if (visiblePool.length === 0) {
    return {
      nodes: [],
      edges: [],
      matchingIds: [],
      highlightedIds: [],
      stats: { totalNodes: 0, managerCount: 0, maxDepth: 0 },
    };
  }

  const allById = new Map(employees.map((e) => [e.id, e]));
  const byId = new Map(visiblePool.map((e) => [e.id, e]));
  const childrenMap = new Map();
  for (const emp of visiblePool) childrenMap.set(emp.id, []);

  // Resolve nearest visible ancestor so an employee whose direct manager exited never floats at CEO level
  const resolveVisibleManagerId = (emp) => {
    let cursorId = emp.managerId;
    const seen = new Set([emp.id]);
    while (cursorId && !seen.has(cursorId)) {
      seen.add(cursorId);
      if (byId.has(cursorId)) return cursorId;
      cursorId = allById.get(cursorId)?.managerId || null;
    }
    return null;
  };

  const roots = [];
  for (const emp of visiblePool) {
    const visibleMgrId = resolveVisibleManagerId(emp);
    if (visibleMgrId && visibleMgrId !== emp.id) {
      childrenMap.get(visibleMgrId).push(emp);
    } else {
      roots.push(emp);
    }
  }

  const sortOrder = (a, b) =>
    (a.level || 9) - (b.level || 9) ||
    String(a.department).localeCompare(String(b.department)) ||
    String(a.name).localeCompare(String(b.name));

  roots.sort(sortOrder);
  for (const list of childrenMap.values()) list.sort(sortOrder);

  // Count full subtree descendants for collapsed badges
  const descendantCache = new Map();
  const countDescendants = (empId, guard = new Set()) => {
    if (descendantCache.has(empId)) return descendantCache.get(empId);
    if (guard.has(empId)) return 0;
    const nextGuard = new Set(guard);
    nextGuard.add(empId);
    let total = 0;
    for (const child of childrenMap.get(empId) || []) {
      total += 1 + countDescendants(child.id, nextGuard);
    }
    descendantCache.set(empId, total);
    return total;
  };

  // Search matching + ancestor highlighting
  const q = searchQuery.trim().toLowerCase();
  const matchingIds = [];
  const highlightedIds = new Set();

  if (q) {
    for (const emp of visiblePool) {
      const hit =
        emp.id.toLowerCase().includes(q) ||
        emp.name.toLowerCase().includes(q) ||
        emp.designation.toLowerCase().includes(q) ||
        emp.department.toLowerCase().includes(q);
      if (hit) {
        matchingIds.push(emp.id);
        let cursor = emp;
        const guard = new Set();
        while (cursor && !guard.has(cursor.id)) {
          guard.add(cursor.id);
          highlightedIds.add(cursor.id);
          const mgrId = resolveVisibleManagerId(cursor);
          cursor = mgrId ? byId.get(mgrId) : null;
        }
      }
    }
  }

  // Compute subtree horizontal slot width; stack pure-leaf reports vertically below L2/L3 managers
  const slotWidthCache = new Map();
  const slotUnit = NODE_WIDTH + HORIZONTAL_GAP;
  const LEAF_INDENT = 36;
  const LEAF_STACK_SLOT = NODE_WIDTH + LEAF_INDENT + HORIZONTAL_GAP;
  const LEAF_ROW_HEIGHT = 114;

  const isVerticalLeafStack = (empId, depth, guard = new Set()) => {
    if (depth < 1 || collapsedSet.has(empId)) return false;
    const direct = childrenMap.get(empId) || [];
    if (direct.length === 0) return false;
    return direct.every((ch) => !guard.has(ch.id) && (childrenMap.get(ch.id) || []).length === 0);
  };

  const getSubtreeWidth = (empId, depth = 0, guard = new Set()) => {
    const cacheKey = `${empId}:${depth >= 1 ? 1 : 0}`;
    if (slotWidthCache.has(cacheKey)) return slotWidthCache.get(cacheKey);
    if (guard.has(empId)) return slotUnit;
    const nextGuard = new Set(guard);
    nextGuard.add(empId);
    const children = collapsedSet.has(empId) ? [] : childrenMap.get(empId) || [];
    let width = slotUnit;
    if (children.length > 0) {
      width = isVerticalLeafStack(empId, depth, nextGuard)
        ? LEAF_STACK_SLOT
        : children.reduce((sum, ch) => sum + getSubtreeWidth(ch.id, depth + 1, nextGuard), 0);
    }
    slotWidthCache.set(cacheKey, width);
    return width;
  };

  const nodes = [];
  const edges = [];
  let maxDepth = 0;

  const makeNodeData = (emp, isCollapsed) => {
    const directChildren = childrenMap.get(emp.id) || [];
    const matchesDept = deptFilter === 'All' || emp.department === deptFilter;
    const isSearchMatch = q ? matchingIds.includes(emp.id) : false;
    const isOnHighlightedChain = q ? highlightedIds.has(emp.id) : false;
    const dimmed =
      (deptFilter !== 'All' && !matchesDept) ||
      (q && !isOnHighlightedChain);

    return {
      employee: emp,
      deptAccent: getDepartmentAccent(emp.department),
      directCount: directChildren.length,
      totalTeamCount: countDescendants(emp.id),
      isCollapsed,
      isSearchMatch,
      isOnHighlightedChain,
      dimmed,
    };
  };

  const layoutSubtree = (emp, xStart, depth, guard = new Set()) => {
    if (guard.has(emp.id)) return;
    const nextGuard = new Set(guard);
    nextGuard.add(emp.id);
    if (depth + 1 > maxDepth) maxDepth = depth + 1;

    const myWidth = getSubtreeWidth(emp.id, depth);
    const stackLeaves = isVerticalLeafStack(emp.id, depth, nextGuard);
    const nodeX = stackLeaves
      ? xStart + Math.round((HORIZONTAL_GAP || 0) / 2)
      : xStart + myWidth / 2 - NODE_WIDTH / 2;
    const y = depth * LEVEL_HEIGHT;

    const directChildren = childrenMap.get(emp.id) || [];
    const isCollapsed = collapsedSet.has(emp.id);

    nodes.push({
      id: emp.id,
      type: 'orgNode',
      position: { x: Math.round(nodeX), y },
      data: makeNodeData(emp, isCollapsed),
    });

    if (isCollapsed || directChildren.length === 0) return;

    if (stackLeaves) {
      if (depth + 2 > maxDepth) maxDepth = depth + 2;
      directChildren.forEach((child, idx) => {
        const edgeHighlighted = q && highlightedIds.has(emp.id) && highlightedIds.has(child.id);
        edges.push({
          id: `e-${emp.id}-${child.id}`,
          source: emp.id,
          sourceHandle: 'trunk',
          target: child.id,
          targetHandle: 'left',
          type: 'smoothstep',
          animated: edgeHighlighted,
          style: {
            stroke: edgeHighlighted ? '#0F8B8D' : '#94A3B8',
            strokeWidth: edgeHighlighted ? 2.5 : 1.5,
            opacity: q && !edgeHighlighted ? 0.35 : 0.85,
          },
        });
        nodes.push({
          id: child.id,
          type: 'orgNode',
          position: {
            x: Math.round(nodeX + LEAF_INDENT),
            y: (depth + 1) * LEVEL_HEIGHT + idx * LEAF_ROW_HEIGHT,
          },
          data: makeNodeData(child, false),
        });
      });
      return;
    }

    let childCursorX = xStart;
    for (const child of directChildren) {
      const childWidth = getSubtreeWidth(child.id, depth + 1);
      const edgeHighlighted = q && highlightedIds.has(emp.id) && highlightedIds.has(child.id);
      edges.push({
        id: `e-${emp.id}-${child.id}`,
        source: emp.id,
        target: child.id,
        type: 'smoothstep',
        animated: edgeHighlighted,
        style: {
          stroke: edgeHighlighted ? '#0F8B8D' : '#94A3B8',
          strokeWidth: edgeHighlighted ? 2.5 : 1.5,
          opacity: q && !edgeHighlighted ? 0.35 : 0.85,
        },
      });
      layoutSubtree(child, childCursorX, depth + 1, nextGuard);
      childCursorX += childWidth;
    }
  };

  let cursorX = 0;
  for (const root of roots) {
    const rootWidth = getSubtreeWidth(root.id, 0);
    layoutSubtree(root, cursorX, 0);
    cursorX += rootWidth + HORIZONTAL_GAP * 2;
  }

  const managerCount = visiblePool.filter((e) => (childrenMap.get(e.id) || []).length > 0).length;

  return {
    nodes,
    edges,
    matchingIds,
    highlightedIds: Array.from(highlightedIds),
    stats: {
      totalNodes: nodes.length,
      totalPeople: visiblePool.length,
      managerCount,
      maxDepth,
    },
  };
}

/**
 * Simple RFC-4180 CSV parser handling quoted commas and CRLF/LF endings.
 */
export function parseCsvText(csvText = '') {
  const lines = [];
  let row = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i += 1) {
    const ch = csvText[i];
    const next = csvText[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(cell.trim());
      if (row.some((v) => v !== '')) lines.push(row);
      row = [];
      cell = '';
      i += 1;
    } else if (ch === '\n' || ch === '\r') {
      row.push(cell.trim());
      if (row.some((v) => v !== '')) lines.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell.trim());
    if (row.some((v) => v !== '')) lines.push(row);
  }

  if (lines.length < 2) return [];
  const headers = lines[0].map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ''));
  return lines.slice(1).map((vals, idx) => {
    const obj = { _rowNum: idx + 2 };
    headers.forEach((key, colIdx) => {
      if (key) obj[key] = vals[colIdx] ?? '';
    });
    return obj;
  });
}

function normalizeHeaderKey(raw) {
  return String(raw || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

/**
 * Reads an uploaded .csv or .xlsx File/Blob and extracts normalized row objects.
 */
export async function parseEmployeeImportFile(file) {
  if (!file) return { rawRows: [], error: 'No file selected.' };
  const name = String(file.name || '').toLowerCase();

  if (name.endsWith('.csv')) {
    const text = await file.text();
    const rawRows = parseCsvText(text);
    if (rawRows.length === 0) {
      return { rawRows: [], error: 'CSV file appears empty or missing header/data rows.' };
    }
    return { rawRows, error: null };
  }

  if (name.endsWith('.xlsx') || name.endsWith('.xls')) {
    try {
      const buf = await file.arrayBuffer();
      const { default: ExcelJS } = await import('exceljs');
      const wb = new ExcelJS.Workbook();
      await wb.xlsx.load(buf);
      const sheet = wb.worksheets[0];
      if (!sheet || sheet.rowCount < 2) {
        return { rawRows: [], error: 'Excel worksheet is empty or missing rows.' };
      }

      const headers = [];
      sheet.getRow(1).eachCell({ includeEmpty: true }, (cell, colNumber) => {
        headers[colNumber] = normalizeHeaderKey(cell.text || cell.value);
      });

      const rawRows = [];
      for (let r = 2; r <= sheet.rowCount; r += 1) {
        const excelRow = sheet.getRow(r);
        const rowObj = { _rowNum: r };
        let hasValue = false;
        excelRow.eachCell({ includeEmpty: false }, (cell, colNumber) => {
          const key = headers[colNumber];
          if (!key) return;
          let val = cell.value;
          if (val instanceof Date) {
            val = val.toISOString().slice(0, 10);
          } else if (val && typeof val === 'object' && val.text) {
            val = val.text;
          }
          const strVal = String(val ?? '').trim();
          if (strVal) {
            rowObj[key] = strVal;
            hasValue = true;
          }
        });
        if (hasValue) rawRows.push(rowObj);
      }
      if (rawRows.length === 0) {
        return { rawRows: [], error: 'No data rows found beneath Excel headers.' };
      }
      return { rawRows, error: null };
    } catch {
      return { rawRows: [], error: 'Unable to parse Excel file. Please use the provided .xlsx or .csv template.' };
    }
  }

  return { rawRows: [], error: 'Unsupported file format. Upload a .xlsx or .csv file.' };
}

/**
 * Validates raw imported rows row-by-row for duplicate emails, phone digits, joining dates,
 * reporting manager resolution, and default salary creation.
 */
export function validateBulkEmployeeRows(
  rawRows = [],
  existingEmployees = [],
  allowedDepartments = []
) {
  const existingEmailSet = new Set(
    existingEmployees.map((e) => String(e.email || '').trim().toLowerCase()).filter(Boolean)
  );
  const seenImportEmails = new Set();
  const virtualEmployees = [...existingEmployees];

  const byId = new Map(existingEmployees.map((e) => [e.id.toLowerCase(), e]));
  const byEmail = new Map(existingEmployees.map((e) => [String(e.email || '').toLowerCase(), e]));
  const byName = new Map(existingEmployees.map((e) => [String(e.name || '').toLowerCase(), e]));

  const pick = (row, keys) => {
    for (const k of keys) {
      if (row[k] !== undefined && String(row[k]).trim() !== '') return String(row[k]).trim();
    }
    return '';
  };

  const validatedRows = rawRows.map((row, idx) => {
    const errors = [];
    const name = pick(row, ['name', 'fullname', 'employeename']);
    const designation = pick(row, ['designation', 'role', 'title', 'jobtitle']);
    const department = pick(row, ['department', 'dept']) || allowedDepartments[0] || 'IT';
    const email = pick(row, ['email', 'workemail', 'emailaddress']).toLowerCase();
    const mobile = pick(row, ['mobile', 'phone', 'phonenumber', 'contact']);
    const joiningDate = pick(row, ['joiningdate', 'doj', 'startdate']) || '2026-12-01';
    const location = pick(row, ['location', 'city', 'office']) || 'Bengaluru';
    const employmentType = pick(row, ['employmenttype', 'type']) || 'Full-time';
    const managerInput = pick(row, ['manager', 'reportingmanager', 'managerid', 'reportsto']);
    const basicRaw = Number(pick(row, ['basic', 'basicsalary', 'salary']).replace(/[^0-9.]/g, '')) || 22000;

    if (!name) errors.push('Full name is required');
    if (!designation) errors.push('Designation is required');

    const emailRx = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!email) {
      errors.push('Email is required');
    } else if (!emailRx.test(email)) {
      errors.push('Invalid email syntax');
    } else if (existingEmailSet.has(email)) {
      errors.push('Email already exists in directory');
    } else if (seenImportEmails.has(email)) {
      errors.push('Duplicate email within import file');
    }

    const digits = mobile.replace(/\D/g, '');
    if (!mobile) {
      errors.push('Mobile number is required');
    } else if (!(digits.length === 10 || (digits.length === 12 && digits.startsWith('91')))) {
      errors.push('Mobile must have 10 digits');
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(joiningDate)) {
      errors.push('Joining date must be YYYY-MM-DD');
    }

    // Resolve reporting manager safely (ID -> email -> exact name)
    let matchedMgr = null;
    if (managerInput) {
      const mKey = managerInput.toLowerCase();
      matchedMgr = byId.get(mKey) || byEmail.get(mKey) || byName.get(mKey) || null;
      if (!matchedMgr) {
        errors.push(`Manager "${managerInput}" not found`);
      }
    } else {
      // Default to CEO / Level 1 head if omitted
      matchedMgr = existingEmployees.find((e) => e.level === 1 || !e.managerId) || null;
    }

    if (basicRaw < 5000) {
      errors.push('Basic salary must be at least Rs 5,000');
    }

    const valid = errors.length === 0;
    let assignedId = '-';

    if (valid) {
      seenImportEmails.add(email);
      assignedId = generateCompanyEmployeeId(virtualEmployees);
    }

    const employeeRecord = valid
      ? {
          id: assignedId,
          name,
          designation,
          department,
          level: matchedMgr ? Math.min(4, (matchedMgr.level || 2) + 1) : 2,
          role: 'employee',
          managerId: matchedMgr ? matchedMgr.id : null,
          manager: matchedMgr ? matchedMgr.name : '-',
          joiningDate,
          employmentType,
          location,
          mobile,
          email,
          status: 'Active',
          lastWorkingDay: null,
          shiftId: department === 'Operations' ? 'SH-OPS' : 'SH-GEN',
          bankName: 'HDFC Bank',
          bankAccount: `5010048830${String(4500 + idx).padStart(4, '0')}`,
          pan: `IMPDE${String(1000 + idx).padStart(4, '0')}K`,
          uan: `10099887${String(4100 + idx).padStart(4, '0')}`,
          salaryStructure: {
            basic: Math.round(basicRaw),
            hra: Math.round(basicRaw * 0.4),
            conveyance: 1600,
            special: Math.round(basicRaw * 0.25),
            otherDeduction: 0,
          },
        }
      : null;

    if (employeeRecord) {
      virtualEmployees.push(employeeRecord);
    }

    return {
      rowNumber: row._rowNum || idx + 2,
      raw: { name, designation, department, email, mobile, joiningDate, location, manager: matchedMgr?.name || managerInput || '-', basic: basicRaw },
      assignedId,
      valid,
      errors,
      employeeRecord,
    };
  });

  const validRows = validatedRows.filter((r) => r.valid).map((r) => r.employeeRecord);
  return {
    rows: validatedRows,
    validRows,
    validCount: validRows.length,
    errorCount: validatedRows.length - validRows.length,
  };
}

/**
 * Exports either an Employee Master .xlsx workbook or a ready-to-fill Bulk Import Template .xlsx.
 */
export async function buildEmployeeMasterWorkbook(
  employees = [],
  salaryStructures = {},
  { companyName = 'PeopleDesk HRMS', templateOnly = false, includeUnmaskedSalary = false } = {}
) {
  const { default: ExcelJS } = await import('exceljs');
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet(templateOnly ? 'Import Template' : 'Employee Master');

  if (templateOnly) {
    ws.columns = [
      { header: 'Name', key: 'name', width: 22 },
      { header: 'Designation', key: 'designation', width: 24 },
      { header: 'Department', key: 'department', width: 16 },
      { header: 'Email', key: 'email', width: 28 },
      { header: 'Mobile', key: 'mobile', width: 16 },
      { header: 'Joining Date', key: 'joiningDate', width: 14 },
      { header: 'Employment Type', key: 'employmentType', width: 16 },
      { header: 'Location', key: 'location', width: 16 },
      { header: 'Manager', key: 'manager', width: 20 },
      { header: 'Basic Salary', key: 'basic', width: 15 },
    ];
    const headerRow = ws.getRow(1);
    headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    headerRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1F3A5F' } };
    ws.addRow({
      name: 'Riya Deshpande',
      designation: 'Product Analyst',
      department: 'IT',
      email: 'riya.d@nexacore.demo',
      mobile: '9876501234',
      joiningDate: '2026-12-15',
      employmentType: 'Full-time',
      location: 'Bengaluru',
      manager: employees[0]?.name || '',
      basic: 28000,
    });
    return wb.xlsx.writeBuffer();
  }

  ws.mergeCells('A1:J1');
  const titleCell = ws.getCell('A1');
  titleCell.value = `${companyName} — Employee Directory Export`;
  titleCell.font = { bold: true, size: 13, color: { argb: 'FFFFFFFF' } };
  titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1F3A5F' } };
  titleCell.alignment = { vertical: 'middle', horizontal: 'left' };
  ws.getRow(1).height = 26;

  ws.columns = [
    { key: 'id', width: 11 },
    { key: 'name', width: 22 },
    { key: 'designation', width: 24 },
    { key: 'department', width: 15 },
    { key: 'manager', width: 20 },
    { key: 'joiningDate', width: 14 },
    { key: 'employmentType', width: 14 },
    { key: 'location', width: 14 },
    { key: 'status', width: 15 },
    { key: 'gross', width: 16 },
  ];

  const hdr = ws.addRow(['Emp ID', 'Name', 'Designation', 'Department', 'Reporting Manager', 'Joining Date', 'Type', 'Location', 'Status', includeUnmaskedSalary ? 'Monthly Gross (Rs)' : 'Compensation']);
  hdr.font = { bold: true, color: { argb: 'FF1E293B' } };
  hdr.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } };

  for (const emp of employees) {
    const struct = salaryStructures?.[emp.id];
    const monthlyGross = struct
      ? Number(struct.basic || 0) + Number(struct.hra || 0) + Number(struct.conveyance || 0) + Number(struct.special || 0)
      : 0;
    ws.addRow([
      emp.id,
      emp.name,
      emp.designation,
      emp.department,
      emp.manager || '-',
      formatDate(emp.joiningDate),
      emp.employmentType,
      emp.location,
      emp.status,
      includeUnmaskedSalary ? monthlyGross : 'Masked',
    ]);
  }

  return wb.xlsx.writeBuffer();
}
