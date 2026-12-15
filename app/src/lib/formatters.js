import { format, parseISO, isValid } from 'date-fns';

/**
 * Formats a number using Indian numbering commas (e.g. 1,00,000).
 */
export function formatIndianNumber(value) {
  const num = Number(value ?? 0);
  if (!Number.isFinite(num)) return '0';
  return new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: 0,
  }).format(Math.round(num));
}

/**
 * Formats an amount as Indian Rupees (e.g. Rs 1,00,000).
 */
export function formatCurrency(value) {
  return `Rs ${formatIndianNumber(value)}`;
}

/**
 * Formats an ISO date string (YYYY-MM-DD) as DD-MMM-YYYY (e.g. 09-Nov-2026).
 */
export function formatDate(isoDate) {
  if (!isoDate) return '-';
  const parsed = parseISO(String(isoDate));
  if (!isValid(parsed)) return String(isoDate);
  return format(parsed, 'dd-MMM-yyyy');
}

/**
 * Formats an ISO timestamp for audit logs (e.g. 09-Nov-2026 09:30:15).
 */
export function formatDateTime(isoDateTime) {
  if (!isoDateTime) return '-';
  const parsed = new Date(isoDateTime);
  if (Number.isNaN(parsed.getTime())) return String(isoDateTime);
  return format(parsed, 'dd-MMM-yyyy HH:mm:ss');
}

/**
 * Formats a percentage to 1 decimal place (e.g. 98.0%).
 */
export function formatPercent(value) {
  const num = Number(value ?? 0);
  if (!Number.isFinite(num)) return '0.0%';
  return `${num.toFixed(1)}%`;
}

/**
 * Masks mobile numbers while keeping prefix and last 3 digits visible.
 */
export function maskMobile(mobile) {
  if (!mobile) return '-';
  const digits = String(mobile).replace(/\D/g, '');
  if (digits.length < 5) return 'xxxxx';
  const lastThree = digits.slice(-3);
  const firstTwo = digits.length > 10 ? digits.slice(-10, -8) : digits.slice(0, 2);
  return `${firstTwo}xxxxx${lastThree}`;
}

/**
 * Masks email addresses (e.g. anxxxx@example.com).
 */
export function maskEmail(email) {
  if (!email) return '-';
  const [local, domain] = String(email).split('@');
  if (!domain) return 'xxxx';
  const visible = local.slice(0, 2);
  return `${visible}xxxx@${domain}`;
}

/**
 * Masks salary figures until HR explicitly reveals them.
 */
export function maskSalary() {
  return 'Rs xx,xxx';
}

/**
 * Masks PAN IDs (e.g. ABxxxxx34F).
 */
export function maskPan(pan) {
  if (!pan) return '-';
  const s = String(pan).trim();
  if (s.length < 5) return 'xxxxx';
  return `${s.slice(0, 2)}xxxxx${s.slice(-3)}`;
}

/**
 * Masks bank account numbers, showing only the trailing 4 digits.
 */
export function maskBankAccount(account) {
  if (!account) return '-';
  const clean = String(account).replace(/\s+/g, '');
  if (clean.length <= 4) return 'xxxx';
  return `XXXX-XXXX-${clean.slice(-4)}`;
}

/**
 * Generates the next employee ID like EMP011 from the existing employee list.
 */
export function generateNextEmployeeId(employees = []) {
  let maxNum = 0;
  for (const emp of employees) {
    const match = /^EMP(\d+)$/i.exec(emp.id || '');
    if (match) {
      const num = parseInt(match[1], 10);
      if (num > maxNum) maxNum = num;
    }
  }
  return `EMP${String(maxNum + 1).padStart(3, '0')}`;
}

/**
 * Generates the next company-scoped employee ID preserving existing prefixes (e.g., VR013 vs EMP041).
 */
export function generateCompanyEmployeeId(employees = [], fallbackPrefix = 'EMP') {
  const prefixes = {};
  for (const emp of employees) {
    const m = /^([A-Z]+)(\d+)$/i.exec(emp.id || '');
    if (m) {
      const p = m[1].toUpperCase();
      prefixes[p] = (prefixes[p] || 0) + 1;
    }
  }
  const dominantPrefix =
    Object.entries(prefixes).sort((a, b) => b[1] - a[1])[0]?.[0] || fallbackPrefix;
  let maxNum = 0;
  const rx = new RegExp(`^${dominantPrefix}(\\d+)$`, 'i');
  for (const emp of employees) {
    const match = rx.exec(emp.id || '');
    if (match) {
      const num = parseInt(match[1], 10);
      if (num > maxNum) maxNum = num;
    }
  }
  return `${dominantPrefix}${String(maxNum + 1).padStart(3, '0')}`;
}

const ONES = [
  '',
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
  'Ten',
  'Eleven',
  'Twelve',
  'Thirteen',
  'Fourteen',
  'Fifteen',
  'Sixteen',
  'Seventeen',
  'Eighteen',
  'Nineteen',
];

const TENS = [
  '',
  '',
  'Twenty',
  'Thirty',
  'Forty',
  'Fifty',
  'Sixty',
  'Seventy',
  'Eighty',
  'Ninety',
];

function twoDigitsToWords(n) {
  if (n < 20) return ONES[n];
  const ten = Math.floor(n / 10);
  const unit = n % 10;
  return unit ? `${TENS[ten]} ${ONES[unit]}` : TENS[ten];
}

function threeDigitsToWords(n) {
  const hundred = Math.floor(n / 100);
  const rem = n % 100;
  if (hundred && rem) return `${ONES[hundred]} Hundred ${twoDigitsToWords(rem)}`;
  if (hundred) return `${ONES[hundred]} Hundred`;
  return twoDigitsToWords(rem);
}

/**
 * Converts a non-negative integer into Indian Rupees wording (Crore/Lakh/Thousand).
 */
export function numberToIndianWords(amount) {
  const num = Math.round(Number(amount ?? 0));
  if (!Number.isFinite(num) || num <= 0) return 'Rupees Zero Only';

  let remaining = num;
  const parts = [];

  const crore = Math.floor(remaining / 10000000);
  remaining %= 10000000;
  if (crore > 0) parts.push(`${twoDigitsToWords(crore)} Crore`);

  const lakh = Math.floor(remaining / 100000);
  remaining %= 100000;
  if (lakh > 0) parts.push(`${twoDigitsToWords(lakh)} Lakh`);

  const thousand = Math.floor(remaining / 1000);
  remaining %= 1000;
  if (thousand > 0) parts.push(`${twoDigitsToWords(thousand)} Thousand`);

  if (remaining > 0) parts.push(threeDigitsToWords(remaining));

  return `Rupees ${parts.join(' ')} Only`;
}

