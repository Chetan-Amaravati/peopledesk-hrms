# HR formulas cheat sheet (with a worked example)

## Attendance
- Working days = days in month - weekly offs - not-joined days
- Present = P + LP (late still counts as present)
- Attendance % = (Present + approved leave) / Working days
- Unpaid days = Absent + Not joined

## Leave
- Leave days = calendar days between from and to, excluding Sundays
- Balance = yearly entitlement - used so far - used this month

## Payroll
- Gross = Basic + HRA + Conveyance + Special allowance
- Paid days = 30 - unpaid days
- Earned amount = monthly amount x paid days / 30
- PF (employee) = 12% x MIN(earned basic, PF ceiling)
- ESI = 0.75% (employee) and 3.25% (employer) of earned gross, only if full-month gross <= Rs 21,000
- Net pay = earned gross - PF - ESI - professional tax - other deductions
- Employer cost = earned gross + employer PF + employer ESI

## Worked example: Karthik Gowda (EMP008), November 2026
1. Attendance: 25 working days, 2 absent, so unpaid days = 2 and paid days = 28.
2. Monthly salary: Basic 10,500 + HRA 4,200 + Conveyance 1,600 + Special 3,200 = 19,500.
3. Earned: Basic 10,500 x 28/30 = 9,800. HRA 3,920. Conveyance 1,493. Special 2,987. Earned gross = 18,200.
4. PF: 12% x 9,800 = 1,176 (below the 25,000 ceiling).
5. ESI: full-month gross 19,500 is at most 21,000, so it applies. Employee 0.75% x 18,200 = 136.5, rounded up to 137.
6. Professional tax: 18,200 is below 25,000, so 0.
7. Other deduction: salary advance recovery 1,000.
8. Total deductions = 1,176 + 137 + 0 + 1,000 = 2,313.
9. Net pay = 18,200 - 2,313 = 15,887.
10. Employer: PF 1,176, ESI 3.25% x 18,200 = 591.5, rounded up to 592. Employer cost = 18,200 + 1,176 + 592 = 19,968.

## Why Arjun (EMP005) pays only Rs 3,000 PF
His basic is Rs 50,000, but PF is calculated on the ceiling of Rs 25,000: 12% x 25,000 = 3,000.

## Why Meera (EMP004) is paid for 22 days
She joined on 9 November. The 8 days before that are "not joined" (unpaid), so paid days = 30 - 8 = 22 (19 working days plus 3 Sundays).

## Statutory reference (verify before real use)
- PF ceiling Rs 25,000 from 17-Sep-2026 (Gazette S.O. 5109(E); PIB 16 and 18 Sep 2026). Earlier Rs 15,000.
- ESI ceiling Rs 21,000, employee 0.75%, employer 3.25%.
- Professional Tax slab is an assumption in this workbook.
