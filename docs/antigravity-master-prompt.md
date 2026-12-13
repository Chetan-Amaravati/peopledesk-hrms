# Master prompt for Antigravity

How to use: open the whole `peopledesk-hrms` folder in Antigravity, choose **Planning mode**, paste everything inside the box. The agent will stop after each milestone. Review, run, then reply `Milestone approved. Continue.`

```
You are building "PeopleDesk HRMS", a desktop web application for an HR Operations practical assessment. Read AGENTS.md, data/seed.json and docs/expected-results.md first. They are the source of truth. Build inside the app/ folder.

GOAL
A neat, impressive, desktop-only HRMS that covers: employee database, attendance, leave, payroll with PF and ESI, onboarding, five HR reports, and a workflow page. All data is dummy (data/seed.json). The numbers shown must match docs/expected-results.md exactly.

TECH
React + Vite, Tailwind CSS, React Router, Recharts, exceljs (Excel export), lucide-react, date-fns, vitest. No backend. State in a React context with useReducer, persisted to localStorage, seeded from data/seed.json (copy it to app/src/data/seed.json). Add a "Reset demo data" button.

DESKTOP ONLY
Design for 1440x900 and make it work from 1280px. Fixed 240px navy sidebar, top bar with page title, month label (November 2026) and an "HR Admin" badge. Below 1100px width show a centred notice: "PeopleDesk is designed for desktop screens. Please open it on a computer." Do not build mobile layouts.

BUSINESS RULES (write as pure functions in src/lib, with vitest tests that assert the values in docs/expected-results.md)
- Month: November 2026, 30 days. Sunday is weekly off.
- Attendance codes: P present, LP late present, A absent, WO weekly off, CL/SL/EL leave, NJ not joined.
- Working days = days in month - WO - NJ.
- Present = P + LP. Leave = CL + SL + EL.
- Attendance % = (Present + Leave) / Working days. Also show Present % = Present / Working days.
- Unpaid days = A + NJ.
- Flags: "High absenteeism" if absent >= 2; "Frequent late marks" if LP >= 3; attendance % below 90% shown in red.
- Leave days between two dates exclude Sundays. Balance = entitlement - used till October - used in November. Block a leave request if it exceeds the balance.
- Payroll: paid days = 30 - unpaid days. Earned component = ROUND(monthly component x paid days / 30). Earned gross = sum of earned components.
- PF (employee) = ROUND(12% x MIN(earned basic, PF ceiling 25,000)). Employer PF uses the same wage.
- ESI applies only if FULL-MONTH gross <= 21,000. ESI employee = ROUNDUP(0.75% x earned gross). ESI employer = ROUNDUP(3.25% x earned gross).
- Professional Tax = 200 if earned gross >= 25,000 (assumption, editable in settings).
- Net pay = earned gross - PF - ESI - PT - other deductions.
- All rates and ceilings come from a settings object. Add a Settings page where they can be edited, each with a note about its source and a clear label "Verify before real use".

PAGES
1. Dashboard: KPI cards (headcount, present today style summary for the month, average attendance %, leave days taken, net payroll, pending onboarding items). Charts: headcount by department, attendance % by employee, payroll cost split. A "Needs attention" list: absenteeism, late patterns, pending documents, employee on notice period.
2. Employees: table with search, department filter, status badges, and a department-wise grouped view toggle. Add/Edit in a right-side drawer with validation (required fields, valid email, 10-digit mobile, joining date). Employee ID auto-generates (EMP011...). Profile drawer shows personal details, attendance summary, leave balance and salary. Sensitive fields (salary, mobile, email) are masked by default (for example 98xxxxx210) with a "Reveal" button that writes an entry to the audit log.
3. Attendance: month register grid (employees x 30 days), colour-coded codes, click a cell to change code from a small menu, weekends shaded, summary columns (working days, present, late, absent, leave, attendance %, flags). Filters for department. Sticky first columns. A "Discrepancies" tab: employees with Absent or Late entries, where HR can raise a Regularization (reason, proposed code, status Pending / Approved / Rejected). Approving updates the register and logs it.
4. Leave: tabs for Requests, Balances and Monthly Summary. "Apply leave" modal (employee, type, from, to, reason) shows days and balance before saving, with approve/reject buttons. Balance cards per type. Monthly summary by type and by employee.
5. Payroll: a table for the 5 payroll employees with earnings, deductions, net pay. Salary structure editable. Status flow Draft -> Processed -> Paid with a confirmation dialog; once Processed, the month is locked. Click a row to open a printable payslip (company header, employee details, earnings, deductions, net pay in words, "computer generated" footer). Show a statutory summary: PF payable, ESI payable, PT payable, total employer cost, due date the 15th of next month. Explain on screen WHY ESI is zero for those above 21,000 and why PF is capped.
6. Onboarding: new joiner EMP004 checklist with categories, status dropdown (Pending / Received / Verified / Not applicable), progress ring, and the Induction checklist as a second tab. Button "Start onboarding" for a new employee that creates the default checklist.
7. Reports: five tabs: Employee Master, Monthly Attendance, Leave Summary, Payroll Summary, New Joiners and Exits (with headcount movement and attrition %). Each has "Export to Excel" (exceljs, with header formatting) and "Print / PDF" buttons.
8. Workflow: a clear visual flow (cards and arrows) of the HR cycle: Recruit -> Onboard -> Employee master -> Attendance -> Leave -> Payroll inputs -> Payroll processing -> Statutory (PF, ESI, PT) -> Reports -> Exit. Under each step: what HR does, what data moves, what can go wrong. This page is a submission deliverable.
9. Audit Log: time, user (HR Admin), action, record, old value, new value. Every edit, reveal, approval and payroll status change writes here.
10. Settings: statutory and policy values (see rules above).

QUALITY
- Loading, empty and error states. Form validation everywhere. Confirmation before delete or lock. Keyboard accessible (focus rings, labels).
- Indian number format (1,00,000), dates as 09-Nov-2026.
- Consistent components: Button, Badge, Card, Table, Drawer, Modal, Tabs, ProgressRing, StatCard.
- No lorem ipsum. Use the seed data.

MILESTONES (stop after each and wait for me)
M1: project setup, layout, router, context + localStorage + reset, seed loading, lib functions with tests (all tests passing), Employees page, Settings page, audit log plumbing.
M2: Attendance (grid, flags, discrepancies/regularization) and Leave (requests, balances, summary).
M3: Payroll (calculation, lock, payslip), Onboarding and Induction.
M4: Reports with Excel export and print, Dashboard, Workflow page, Audit Log page, desktop-width notice, polish.

AT THE END OF EACH MILESTONE
1. Run npm test and npm run build. Report results honestly.
2. Open the app in the browser at 1440x900 and 1280x720 and check the pages built so far. Show screenshots.
3. List files created or changed, how to run, and a 5-line plain-English explanation of how the milestone works, as if I am a beginner.
4. Do not start the next milestone until I say so.

DO NOT
Add real personal data, add a backend, add mobile layouts, add libraries I did not list, or change numbers in data/seed.json.
```

## Handy follow-up prompts
- `Milestone approved. Continue.`
- `Explain src/lib/payroll.js line by line. Then show me the Karthik Gowda (EMP008) calculation using the real values.`
- `Quiz me with 5 interview questions about this milestone, one at a time.`
- `The number for EMP008 net pay does not match docs/expected-results.md. Find the cause first, explain it simply, then fix it.`
- `Take screenshots of every page at 1440x900 and save them in /screenshots.`
