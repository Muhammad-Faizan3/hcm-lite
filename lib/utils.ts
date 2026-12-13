const pad = (n: number): string => String(n).padStart(2, '0');

export const ymd = (d: Date = new Date()): string => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const parseYmd = (s: string): Date => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};

export const isYmd = (s: unknown): s is string => {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  const date = parseYmd(s);
  return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d;
};

// Count Mon-Fri days between two YYYY-MM-DD strings (inclusive)
export function weekdaysBetween(from: string, to: string): number {
  let n = 0;
  for (const d = parseYmd(from); d <= parseYmd(to); d.setDate(d.getDate() + 1)) {
    const w = d.getDay();
    if (w !== 0 && w !== 6) n++;
  }
  return n;
}

// Weekdays of [from,to] that fall inside month "YYYY-MM"
export function weekdaysInMonth(from: string, to: string, month: string): number {
  const [y, m] = month.split('-').map(Number);
  const start = ymd(new Date(y, m - 1, 1));
  const end = ymd(new Date(y, m, 0));
  const a = from > start ? from : start;
  const b = to < end ? to : end;
  return a > b ? 0 : weekdaysBetween(a, b);
}

export interface SalaryInput {
  basic?: number;
  allowances?: number;
  deductions?: number;
}

export interface NetPay {
  gross: number;
  unpaidDeduction: number;
  net: number;
}

// Net pay calculation
export function computeNet(
  { basic = 0, allowances = 0, deductions = 0 }: SalaryInput,
  unpaidDays = 0,
  workingDays = 22,
): NetPay {
  const gross = basic + allowances;
  const unpaidDeduction = Math.round((gross / workingDays) * unpaidDays);
  return { gross, unpaidDeduction, net: Math.max(0, gross - deductions - unpaidDeduction) };
}

export const escapeRegex = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
