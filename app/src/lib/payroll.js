/**
 * Pure payroll and statutory calculation functions for PeopleDesk HRMS.
 * All rates and ceilings are read from the settings object, never hard-coded.
 */

/**
 * Rounds up to the next integer while guarding against IEEE-754 floating point noise.
 */
function roundUpCurrency(value) {
  return Math.ceil(Number(value.toFixed(4)));
}

/**
 * Calculates monthly payroll, statutory deductions, net pay, and employer cost
 * for a single employee with a salary structure.
 */
export function calculateEmployeePayroll(
  empId,
  salaryStructure,
  attendanceSummary,
  settings = {}
) {
  const salaryDivisor = Number(settings.salaryDivisor ?? 30);
  const pfEmployeeRate = Number(settings.pfEmployeeRate ?? 0.12);
  const pfEmployerRate = Number(settings.pfEmployerRate ?? 0.12);
  const pfWageCeiling = Number(settings.pfWageCeiling ?? 25000);
  const esiEmployeeRate = Number(settings.esiEmployeeRate ?? 0.0075);
  const esiEmployerRate = Number(settings.esiEmployerRate ?? 0.0325);
  const esiGrossCeiling = Number(settings.esiGrossCeiling ?? 21000);
  const ptThreshold = Number(settings.professionalTaxThreshold ?? 25000);
  const ptAmount = Number(settings.professionalTax ?? 200);

  const basic = Number(salaryStructure?.basic ?? 0);
  const hra = Number(salaryStructure?.hra ?? 0);
  const conveyance = Number(salaryStructure?.conveyance ?? 0);
  const special = Number(salaryStructure?.special ?? 0);
  const otherDeduction = Number(salaryStructure?.otherDeduction ?? 0);

  const fullGross = basic + hra + conveyance + special;
  const unpaidDays = Number(attendanceSummary?.unpaidDays ?? 0);
  const paidDays = Math.max(0, salaryDivisor - unpaidDays);

  // Prorate each salary component on a 30-day divisor and round to whole rupees
  const earnedBasic = Math.round((basic * paidDays) / salaryDivisor);
  const earnedHra = Math.round((hra * paidDays) / salaryDivisor);
  const earnedConveyance = Math.round((conveyance * paidDays) / salaryDivisor);
  const earnedSpecial = Math.round((special * paidDays) / salaryDivisor);
  const earnedGross = earnedBasic + earnedHra + earnedConveyance + earnedSpecial;

  // PF applies on earned basic, capped at the statutory PF wage ceiling
  const pfWage = Math.min(earnedBasic, pfWageCeiling);
  const pfEmployee = Math.round(pfEmployeeRate * pfWage);
  const pfEmployer = Math.round(pfEmployerRate * pfWage);

  // ESI eligibility depends on FULL-MONTH gross salary, not prorated earned gross
  const esiApplicable = fullGross > 0 && fullGross <= esiGrossCeiling;
  const esiEmployee = esiApplicable ? roundUpCurrency(esiEmployeeRate * earnedGross) : 0;
  const esiEmployer = esiApplicable ? roundUpCurrency(esiEmployerRate * earnedGross) : 0;

  // Professional Tax slab check on earned gross
  const professionalTax = earnedGross >= ptThreshold ? ptAmount : 0;

  const totalDeductions = pfEmployee + esiEmployee + professionalTax + otherDeduction;
  const netPay = earnedGross - totalDeductions;
  const employerCost = earnedGross + pfEmployer + esiEmployer;

  return {
    empId,
    fullBasic: basic,
    fullHra: hra,
    fullConveyance: conveyance,
    fullSpecial: special,
    fullGross,
    unpaidDays,
    paidDays,
    earnedBasic,
    earnedHra,
    earnedConveyance,
    earnedSpecial,
    earnedGross,
    pfWage,
    pfEmployee,
    pfEmployer,
    esiApplicable,
    esiEmployee,
    esiEmployer,
    professionalTax,
    otherDeduction,
    totalDeductions,
    netPay,
    employerCost,
  };
}

/**
 * Calculates payroll rows for all employees present in salaryStructures and aggregates totals.
 */
export function calculatePayrollSummary(
  employees = [],
  salaryStructures = {},
  attendanceByEmployee = {},
  settings = {}
) {
  const rows = [];
  const totals = {
    fullGross: 0,
    earnedGross: 0,
    pfEmployee: 0,
    esiEmployee: 0,
    professionalTax: 0,
    otherDeduction: 0,
    totalDeductions: 0,
    netPay: 0,
    pfEmployer: 0,
    esiEmployer: 0,
    employerCost: 0,
  };

  for (const emp of employees) {
    const structure = salaryStructures[emp.id];
    if (!structure) continue;

    const attSummary = attendanceByEmployee[emp.id] || { unpaidDays: 0 };
    const calc = calculateEmployeePayroll(emp.id, structure, attSummary, settings);

    rows.push({
      ...calc,
      name: emp.name,
      designation: emp.designation,
      department: emp.department,
    });

    totals.fullGross += calc.fullGross;
    totals.earnedGross += calc.earnedGross;
    totals.pfEmployee += calc.pfEmployee;
    totals.esiEmployee += calc.esiEmployee;
    totals.professionalTax += calc.professionalTax;
    totals.otherDeduction += calc.otherDeduction;
    totals.totalDeductions += calc.totalDeductions;
    totals.netPay += calc.netPay;
    totals.pfEmployer += calc.pfEmployer;
    totals.esiEmployer += calc.esiEmployer;
    totals.employerCost += calc.employerCost;
  }

  return {
    rows,
    totals,
    pfPayableTotal: totals.pfEmployee + totals.pfEmployer,
    esiPayableTotal: totals.esiEmployee + totals.esiEmployer,
    ptPayableTotal: totals.professionalTax,
  };
}
