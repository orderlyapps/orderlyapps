import { addMonths, endOfYear, parseISO } from "date-fns";

const MINIMUM_MONTHS_AHEAD = 6;

export function getCleaningScheduleEnd(today: Date, latest_week?: string): Date {
  const current_year = today.getFullYear();
  const latest_year = latest_week ? parseISO(latest_week).getFullYear() : current_year;
  const year_end = endOfYear(new Date(Math.max(current_year, latest_year), 11, 31));
  const minimum_end = addMonths(today, MINIMUM_MONTHS_AHEAD);

  return minimum_end > year_end ? minimum_end : year_end;
}
