# Expected results (November 2026)

The web app must show exactly these numbers. They come from the Excel workbook, which is the reference.

## Attendance

| Emp ID | Working days | Present | Late | Leave | Absent | Unpaid days | Attendance % | Present % |
|---|---|---|---|---|---|---|---|---|
| EMP001 | 25 | 21 | 0 | 4 | 0 | 0 | 100.0% | 84.0% |
| EMP002 | 25 | 25 | 3 | 0 | 0 | 0 | 100.0% | 100.0% |
| EMP003 | 25 | 23 | 1 | 2 | 0 | 0 | 100.0% | 92.0% |
| EMP004 | 19 | 19 | 1 | 0 | 0 | 8 | 100.0% | 100.0% |
| EMP005 | 25 | 25 | 2 | 0 | 0 | 0 | 100.0% | 100.0% |
| EMP006 | 25 | 22 | 0 | 3 | 0 | 0 | 100.0% | 88.0% |
| EMP007 | 25 | 20 | 1 | 5 | 0 | 0 | 100.0% | 80.0% |
| EMP008 | 25 | 21 | 4 | 2 | 2 | 2 | 92.0% | 84.0% |
| EMP009 | 25 | 22 | 2 | 0 | 3 | 3 | 88.0% | 88.0% |
| EMP010 | 25 | 25 | 1 | 0 | 0 | 0 | 100.0% | 100.0% |

Rules: working days = 30 - Sundays - not-joined days. Attendance % = (present + approved leave) / working days. Present includes late. Unpaid days = absent + not joined.

## Leave balances (days)

| Emp ID | CL used Nov | SL used Nov | EL used Nov | CL balance | SL balance | EL balance |
|---|---|---|---|---|---|---|
| EMP001 | 1 | 0 | 3 | 7 | 10 | 9 |
| EMP003 | 0 | 2 | 0 | 7 | 9 | 15 |
| EMP006 | 3 | 0 | 0 | 3 | 9 | 11 |
| EMP007 | 0 | 0 | 5 | 10 | 12 | 4 |
| EMP008 | 1 | 1 | 0 | 8 | 7 | 14 |

Entitlement: CL 12, SL 12, EL 15. Used-till-October values are in data/seed.json. Leave days exclude Sundays.

## Payroll (Rs)

| Emp ID | Gross (full) | Paid days | Earned gross | PF emp | ESI emp | PT | Other | Net pay | PF employer | ESI employer | Employer cost |
|---|---|---|---|---|---|---|---|---|---|---|---|
| EMP001 | 28,000 | 30 | 28,000 | 1,920 | 0 | 200 | 0 | 25,880 | 1,920 | 0 | 29,920 |
| EMP004 | 24,000 | 22 | 17,600 | 1,232 | 0 | 0 | 0 | 16,368 | 1,232 | 0 | 18,832 |
| EMP005 | 100,000 | 30 | 100,000 | 3,000 | 0 | 200 | 0 | 96,800 | 3,000 | 0 | 103,000 |
| EMP008 | 19,500 | 28 | 18,200 | 1,176 | 137 | 0 | 1,000 | 15,887 | 1,176 | 592 | 19,968 |
| EMP010 | 20,500 | 30 | 20,500 | 1,320 | 154 | 0 | 0 | 19,026 | 1,320 | 667 | 22,487 |
| TOTAL | 192,000 |  | 184,300 | 8,648 | 291 | 400 | 1,000 | 173,961 | 8,648 | 1,259 | 194,207 |

Formulas: earned = monthly x paid days / 30, rounded. PF = 12% x min(earned basic, 25,000). ESI applies if full-month gross <= 21,000: employee 0.75%, employer 3.25% of earned gross, rounded up. PT = Rs 200 if earned gross >= 25,000 (assumption).

## Headcount

Opening 9, joiners 1 (EMP004), exits 1 (EMP009, last day 30-Nov-2026), closing 9, monthly attrition 11.1%.

## Other

Company average attendance % = 98.0%. Total late marks 15. Total absent days 5.
Onboarding (EMP004): 11 of 17 applicable items verified (64.7%). Induction: 7 of 11 done (63.6%).
