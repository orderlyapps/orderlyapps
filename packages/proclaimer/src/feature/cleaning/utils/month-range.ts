import { format } from "date-fns";

export interface MonthRange {
  readonly firstMonday: string;
  readonly lastMonday: string;
}

export interface MonthRangeOption extends MonthRange {
  readonly value: string;
  readonly label: string;
}

export function getFirstMondayOfMonth(year: number, month: number): Date {
  const firstDayOfMonth = new Date(year, month, 1);
  const dayOfWeek = firstDayOfMonth.getDay();
  const offsetToMonday = (8 - dayOfWeek) % 7;
  return new Date(year, month, 1 + offsetToMonday);
}

export function getLastMondayOfMonth(year: number, month: number): Date {
  const lastDayOfMonth = new Date(year, month + 1, 0);
  const dayOfWeek = lastDayOfMonth.getDay();
  const daysToSubtract = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
  return new Date(year, month, lastDayOfMonth.getDate() - daysToSubtract);
}

export function formatDateToYyyyMmDd(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Consecutive two-month ranges starting at the current month and sliding
 * forward one month at a time, e.g. "Dec – Jan", "Jan – Feb", "Feb – Mar".
 * The last option reaches up to `count` months ahead.
 */
export function getConsecutiveMonthRangeOptions(count = 3): MonthRangeOption[] {
  const now = new Date();
  const options: MonthRangeOption[] = [];

  for (let i = 0; i < count; i++) {
    const start = new Date(now.getFullYear(), now.getMonth() + i, 1);
    const second = new Date(now.getFullYear(), now.getMonth() + i + 1, 1);

    const firstMonday = getFirstMondayOfMonth(start.getFullYear(), start.getMonth());
    const lastMonday = getLastMondayOfMonth(second.getFullYear(), second.getMonth());

    const sameYear = start.getFullYear() === second.getFullYear();
    const label = sameYear
      ? `${format(start, "MMM")} – ${format(second, "MMM yyyy")}`
      : `${format(start, "MMM yyyy")} – ${format(second, "MMM yyyy")}`;

    options.push({
      value: formatDateToYyyyMmDd(start),
      label,
      firstMonday: formatDateToYyyyMmDd(firstMonday),
      lastMonday: formatDateToYyyyMmDd(lastMonday),
    });
  }

  return options;
}
