# Project rules for the AI agent (read automatically)

Project: PeopleDesk HRMS, a demo HR operations system for a practical assessment.
Owner is a beginner-to-intermediate developer and an HR operations candidate. They must be able to explain every screen and every number.

## Hard rules
1. DESKTOP ONLY. Design for 1280px width and above. Below 1100px show a friendly "Please use a desktop screen" notice. Do not build mobile layouts.
2. DUMMY DATA ONLY. Source of truth: data/seed.json. Expected numbers: docs/expected-results.md. The app must reproduce them exactly.
3. All business rules live in plain functions in app/src/lib (attendance.js, leave.js, payroll.js, reports.js). No calculation inside components.
4. Statutory values (PF, ESI, PT) come from settings, never hard-coded in formulas.
5. Stack: React, Vite, Tailwind CSS, React Router, Recharts, exceljs, lucide-react, date-fns, vitest. No backend, no database, no new libraries without asking. Data persists in localStorage with a "Reset demo data" button.
6. Simple readable code, short comments explaining WHY. One task at a time. After each milestone give: files changed, how to run, how to test, and a 5-line explanation.
7. Never claim something works unless you ran it. Run the tests and open the app in the browser.

## Look and feel
Clean enterprise style. Navy sidebar (#1F3A5F), white content, teal accent (#0F8B8D), soft grey background (#F4F6F9), Inter font. Compact tables, clear status badges (green, amber, red, grey), numbers in Indian format (Rs 1,00,000).
