# Project rules for the AI agent (PeopleDesk HRMS v2 Demo)

Project: PeopleDesk HRMS, a modern, real-time, multi-company HRMS demo (client-side dummy data only, built for an HR Operations & SaaS product assessment).

## Hard rules
1. DESKTOP ONLY (1280px and above). Below 1100px width show a friendly desktop-only notice. Do not build mobile layouts.
2. DUMMY DATA ONLY. No real backend, no paid services, no real authentication. Data lives in seed JSON/JS files (`data/seed.json` + `app/src/data/demoCompanies.js`) and persists in `localStorage` with a **Reset demo data** button.
3. REAL TIME = INSTANT CLIENT SYNC. State changes must appear immediately across all screens and across open browser tabs using `BroadcastChannel` (plus `storage` event fallback). Do not add a server.
4. PRESERVE CORE FORMULAS. Keep the tested business rules in `app/src/lib/` (`attendance.js`, `leave.js`, `payroll.js`, `reports.js`, `formatters.js`) and existing Vitest assertions for `docs/expected-results.md` intact. Extend via pure functions in `app/src/lib/`; no business calculations inside UI components.
5. MULTI-COMPANY & ROLES. Support 2 client companies (`Company A` ~40 employees in a 4-level hierarchy `CEO -> Dept Heads -> Managers -> Employees` preserving `EMP001`–`EMP010` Nov 2026 numbers; `Company B` separate tenant). Each login sees only its active company's data. Roles: `CEO`, `HR Admin`, `Manager`, `Employee`, each with its own sidebar, home dashboard, and protected routes.
6. CORE BUSINESS RULES:
   - Once payroll for a month is `Processed` or `Paid`, block edits to that month's attendance, leave, and salary inputs.
   - Pending leave reserves balance; never allow negative balance or overlapping leave requests.
   - Nobody approves their own leave or regularization request.
   - Every new employee automatically receives leave balances and a salary structure.
   - Salary and contact details are masked by default and every reveal writes to the immutable audit log.
7. ALLOWED TECH STACK: React 18, Vite, Tailwind CSS 4, React Router, Recharts, ExcelJS, Lucide React, `date-fns`, Vitest, plus `shadcn/ui` primitives, FullCalendar (free plugins only), React Flow (`@xyflow/react`), and Framer Motion (`framer-motion`). Check current official documentation before installing; ask before adding any other library.
8. QUALITY & VERIFICATION: Simple readable code, short comments explaining WHY. Build in milestones (`M1`–`M6`), stopping after each. Never claim something works unless you ran `npm test`, `npm run build`, and verified every role + company isolation in the browser with screenshots. No dead buttons or placeholder pages.

## Look and feel
Modern, calm, premium SaaS aesthetic: deep navy (`#1F3A5F` / `#0F172A`) + teal accent (`#0F8B8D`), soft neutral background (`#F4F6F9`), Inter font, light and dark mode, collapsible sidebar, `Ctrl+K` global search, consistent tables/drawers/modals/toasts/empty states, Indian number format (`Rs 1,00,000`), and `dd-MMM-yyyy` dates by default.
