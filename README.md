# PeopleDesk HRMS — HR Operations Practical Assessment

**Live Web App:** https://peopledesk-hrms-zeta.vercel.app  
**GitHub Repository:** https://github.com/Chetan-Amaravati/peopledesk-hrms

PeopleDesk HRMS is a desktop-first HR Operations management system built for **November 2026** (30 days, Sunday weekly off) using dummy employee data (`data/seed.json`). It pairs a formula-driven Excel submission workbook (`data/PeopleDesk_HRMS_Workbook.xlsx`) with an interactive React + Vite web application whose calculations match the workbook and `docs/expected-results.md` down to the rupee.

The demo includes two isolated workspaces—NexaCore Technologies and Veridian Retail—with CEO, HR Admin, Manager and Employee logins. Shared company changes sync immediately across open browser tabs using `BroadcastChannel` with a `localStorage` fallback.

---

## Core Modules & Features

| Module | Route | Key Capabilities |
|---|---|---|
| **Dashboard** | `/` | Executive hero banner, 6 clickable KPI cards, Recharts visualizations (Department Headcount, Employee Attendance % vs 90% target, Payroll Cost Split), and Needs Attention action items |
| **Employees Directory** | `/employees` | Search, department/status filters, Table & department-grouped views, auto-generated `EMP011+` IDs, right-side Add/Edit/Profile drawers, and masked PII (`mobile`, `email`, `salary`) with audited Reveal toggles |
| **Attendance Register** | `/attendance` | 10 × 30 November 2026 grid (`P`, `LP`, `A`, `WO`, `CL`, `SL`, `EL`, `NJ`), clickable cells, interactive legend code highlighter, absenteeism/late flags, and a Discrepancies tab with Regularization workflow |
| **Leave Management** | `/leave` | Leave request modal with real-time Sunday-excluding day calculation and balance validation, Approve/Reject actions, CL/SL/EL balance progress bars, and Monthly Summary reports |
| **Payroll & Statutory** | `/payroll` | Attendance-linked proration (`30 − unpaid days`), EPF (12% capped at ₹25,000), ESIC (`0.75%` + `3.25%` when full-month gross ≤ ₹21,000), PT, 3-step `Draft → Processed (Locked) → Paid` workflow, and printable Payslips |
| **Onboarding & Induction** | `/onboarding` | 18-item Document Verification checklist and 11-item Day-1 to Day-90 Induction checklist with progress rings, status filter pills, quick-verify buttons, and new checklist creation |
| **HR Reports (`R1`–`R5`)** | `/reports` | Employee Master, Monthly Attendance, Leave Summary, Payroll Summary, and New Joiners & Exits (with attrition %) — each with styled `.xlsx` export via `exceljs` and Print/PDF |
| **HR Workflow** | `/workflow` | Interactive 10-stage pipeline map (`01 Recruit` → `10 Exit`) spotlighting HR actions, data handoffs, failure controls, and module dependencies |
| **Audit Log** | `/audit-log` | Immutable log of employee edits, masked field reveals, attendance/leave approvals, payroll locks, and report exports with old → new value chips |
| **Settings** | `/settings` | Editable statutory rates, wage/gross ceilings, PT thresholds, leave entitlements, and attendance flags driving all `src/lib/` formulas |

Additional UX highlights: `Ctrl + K` Quick Jump command modal, persistent `localStorage` state with **Reset demo data**, Indian number formatting (`Rs 1,73,961`), `09-Nov-2026` dates, and a centered desktop-screen notice below `1100px` width.

---

## PeopleDesk v2 Screenshots (`1600 × 1000`)

Captured from the NexaCore HR Admin demo at a desktop viewport. Select an image to open it at full size.

### Dashboard

[![PeopleDesk HR Admin dashboard](screenshots/v2-dashboard.png)](screenshots/v2-dashboard.png)

### Employees Directory

[![Employee directory with masked contact and salary fields](screenshots/v2-employees.png)](screenshots/v2-employees.png)

### Organization Chart

[![Four-level organization chart and employee inspector](screenshots/v2-org-chart.png)](screenshots/v2-org-chart.png)

### Attendance Register

[![Live attendance register and today's check-in board](screenshots/v2-attendance.png)](screenshots/v2-attendance.png)

### Leave Management

[![Leave balances and November 2026 calendar](screenshots/v2-leave.png)](screenshots/v2-leave.png)

### Payroll & Statutory

[![Payroll register with statutory calculations](screenshots/v2-payroll.png)](screenshots/v2-payroll.png)

### HR Reports

[![Employee Master report with Excel and PDF export controls](screenshots/v2-reports.png)](screenshots/v2-reports.png)


---

## Verified November 2026 Metrics

All web application formulas live as pure functions in `app/src/lib/` (`attendance.js`, `leave.js`, `payroll.js`, `reports.js`, `formatters.js`) and are verified by **41 Vitest unit tests** against `docs/expected-results.md`:

- **Headcount & Attrition**: Opening `9`, New Joiners `1` (`EMP004` Meera Iyer, joined `09-Nov-2026`), Exits `1` (`EMP009` Vikram Singh, last day `30-Nov-2026`), Closing `9`, Monthly Attrition **`11.1%`**.
- **Attendance**: Company Average **`98.0%`** (`223 / 244` working days), Total Late Marks `15`, Total Absent Days `5`.
- **Payroll Summary (5 Payroll Employees)**:
  - Total Full-Month Gross: **`Rs 1,92,000`**
  - Total Earned Gross: **`Rs 1,84,300`**
  - Total Net Pay: **`Rs 1,73,961`**
  - EPF Payable (Employee + Employer): **`Rs 17,296`** (`Rs 8,648 + Rs 8,648`, capped at ₹25,000 wage ceiling — e.g., `EMP005` Arjun Reddy PF = `Rs 3,000`)
  - ESIC Payable (Employee + Employer): **`Rs 1,550`** (`Rs 291 + Rs 1,259`, checked on full-month gross ≤ ₹21,000 — applies to `EMP008` Karthik & `EMP010` Sneha)
  - Professional Tax Payable: **`Rs 400`**
  - Total Employer Cost: **`Rs 1,94,207`**
- **Worked Case (`EMP008` Karthik Gowda)**: `2` absent days → `28` paid days → Earned Gross `Rs 18,200` − PF `Rs 1,176` − ESI `Rs 137` − Other `Rs 1,000` = **Net Pay `Rs 15,887`** (`Employer Cost: Rs 19,968`).
- **Onboarding (`EMP004` Meera Iyer)**: `11 / 17` applicable documents verified (`64.7%`), `7 / 11` induction items done (`63.6%`).

---

## Tech Stack

- **Frontend**: React 18, Vite 5, React Router 6, Tailwind CSS 4
- **Charts & UI**: Recharts, Lucide React, `date-fns`
- **Excel Export & Testing**: ExcelJS, Vitest
- **Persistence**: Client-side React Context (`useReducer`) synced to `localStorage` (no backend or database)

---

## Repository Structure

```text
peopledesk-hrms/
├── app/                          # React + Vite web application (Vercel Root Directory)
│   ├── public/_redirects         # SPA fallback for Netlify / Cloudflare Pages
│   ├── src/
│   │   ├── components/           # Layout + reusable UI primitives (Button, Card, Table, Modal, Drawer, etc.)
│   │   ├── context/              # HrmsContext (useReducer + localStorage + audit logging)
│   │   ├── data/seed.json        # Seed data copied from root data/seed.json
│   │   ├── lib/                  # Pure HR business rules + Vitest test suite (__tests__/hrms.test.js)
│   │   └── pages/                # Dashboard, directory, org chart, attendance, leave, payroll, onboarding, reports, workflow, audit and settings
│   ├── vercel.json               # SPA routing rewrite for Vercel
│   └── package.json
├── data/
│   ├── PeopleDesk_HRMS_Workbook.xlsx  # Complete Excel workbook (7 tasks, live formulas)
│   └── seed.json                      # Canonical JSON dataset
├── docs/
│   ├── expected-results.md            # Reference numbers verified by tests
│   ├── hr-formulas-cheatsheet.md      # Formula explanations & Karthik worked example
│   ├── task7-answers.md               # Practical HR assessment answers
│   ├── workflow-explanation.md        # End-to-end HR workflow documentation
│   └── antigravity-master-prompt.md   # Build milestone specification
├── exports/                           # R1–R5 Excel files exported from the app
└── screenshots/                       # Current v2 desktop screenshots at 1600×1000
```

---

## Running Locally & Testing

```bash
cd app
npm install
npm test        # Runs 41 Vitest unit tests verifying attendance, leave, payroll, reports, roles, and multi-company rules
npm run dev     # Starts local dev server (http://localhost:5173)
npm run build   # Builds production bundle into app/dist
```

---

## Deployment (Vercel)

1. Import `Chetan-Amaravati/peopledesk-hrms` on Vercel.
2. Set **Root Directory** to `app` and **Framework Preset** to `Vite`.
3. Leave Environment Variables empty and deploy — `app/vercel.json` handles direct route refreshes.

The live demo follows pushes to the `main` branch. GitHub Actions validates tests and builds through `.github/workflows/ci.yml`, and Vercel deploys successful repository updates.
