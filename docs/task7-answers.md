# Task 7: Practical understanding (say these in your own words)

## 1. How does an HRMS simplify HR operations?
An HRMS stores employee data in one place and connects it to attendance, leave, payroll and reports. HR enters a fact once, and it flows everywhere. It replaces scattered Excel files and repeated typing, which reduces errors. It also automates calculations such as working days, leave balances, PF and ESI, keeps an audit trail, and produces reports in minutes. Example from my workbook: when I mark one absence in the attendance register, that employee's unpaid days and net pay update automatically.

## 2. Difference between payroll and attendance management
Attendance management records who worked, who was late, absent, on leave or on weekly off. It answers "which days count". Payroll uses that result, along with the salary structure and statutory rules, to calculate what each person is paid. It answers "how much". Attendance is an input. Payroll is the output. If attendance is wrong, payroll is wrong, so attendance is closed and checked before payroll runs.

## 3. How are PF and ESI handled in payroll?
PF is 12% of PF wages (basic plus DA) from the employee and 12% from the employer. PF wages are capped at the wage ceiling, which the government raised from Rs 15,000 to Rs 25,000 from 17 September 2026. ESI applies only when gross wages are Rs 21,000 a month or less: the employee pays 0.75% and the employer 3.25% of gross wages, rounded up to the next rupee. In payroll I first check eligibility, then calculate each contribution, deduct the employee share from salary, add the employer share to the company cost, and pay both by the 15th of the next month. In my sample, Karthik (gross Rs 19,500) has ESI, and Arjun (gross Rs 1,00,000) does not, but his PF is capped at Rs 3,000.

## 4. How would you maintain employee data confidentiality?
Give access by role, so only authorised HR staff see salary, bank and ID details. Use individual logins and strong passwords, not shared ones. Mask sensitive fields and record who views or changes data in an audit log. Share files only through approved channels, never personal email or messaging apps. Keep documents in locked cabinets or a protected system, and keep only what is needed. Remove access when someone leaves or changes role. Use dummy data for training and testing. Recently I used only dummy data for this task, as instructed.

## 5. Steps to resolve attendance discrepancies
1. Identify the discrepancy (missing punch, absent versus leave, late mark disputes) using the attendance flags.
2. Talk to the employee and the reporting manager, and collect evidence (biometric log, email, approval).
3. Decide with the manager: present, leave, or loss of pay, according to policy.
4. Correct the record through a regularization with a reason and approval, never by silently overwriting.
5. Update leave balance if leave is applied.
6. Close all corrections before the cut-off date, then lock attendance and run payroll.
7. Note the cause and fix recurring ones (for example, a machine problem or an unclear policy).

## 30-second version of the whole project
"I built an HRMS in Excel with ten dummy employees. Employee master feeds attendance, leave and payroll. Attendance gives working days and unpaid days, leave tracks balances, payroll calculates PF, ESI and net pay, and five reports summarise everything. I also built a desktop web version of it."
