# HRMS workflow explanation (deliverable)

## One line
An HRMS keeps one trusted employee record and feeds it into attendance, leave and payroll, so HR enters each fact once and every report agrees.

## The flow
Recruit -> Onboard -> Employee master -> Attendance -> Leave -> Payroll inputs -> Payroll run -> Statutory filings -> Reports -> Exit

| Step | What HR does | Data created | What can go wrong | Our workbook/app |
|---|---|---|---|---|
| 1. Onboard | Collect documents, issue offer and appointment letters, create employee code | Checklist, documents, ID | Missing UAN, wrong bank details | Onboarding, Induction |
| 2. Employee master | Keep designation, department, joining date, contact, status up to date | One record per employee | Duplicate IDs, stale data | Employees |
| 3. Attendance | Mark daily status, handle late and absent entries | Present, late, absent, weekly off | Missed punches, wrong codes | Attendance |
| 4. Leave | Approve requests, track balances | CL, SL, EL taken and balance | Negative balance, leave not reflected in attendance | Leave Records, Leave Balance |
| 5. Payroll inputs | Close the month: unpaid days, new joiners, exits, advances | Unpaid days, deductions | Late changes after payroll run | Attendance -> Payroll |
| 6. Payroll run | Calculate earnings, PF, ESI, professional tax, net pay | Payslips, bank file | Wrong paid days, wrong ESI eligibility | Payroll |
| 7. Statutory | Pay PF and ESI by the 15th of next month, pay professional tax | Challans, returns | Late payment penalty | R4 Payroll summary |
| 8. Reports | Share master, attendance, leave, payroll, joiners and exits | Management reports | Numbers that do not tie | R1 to R5 |
| 9. Exit | Last working day, full and final settlement, deactivate access | Exit record | Missed recoveries | R5 Joiners-Exits |

## How the modules depend on each other
- Employee master is the base. Every other sheet looks up the employee by Emp ID.
- Attendance gives unpaid days. Leave gives paid leave. Payroll uses both.
- A late change in attendance changes payroll. That is why the month is locked after payroll is processed.
- Reports read from the same data, so they never disagree.

## Controls built in
- Dropdown-only attendance codes and statuses (fewer typing errors)
- Check column in Attendance that must be 0
- Cross-check in the leave report against attendance
- All rates and ceilings in one Assumptions sheet
