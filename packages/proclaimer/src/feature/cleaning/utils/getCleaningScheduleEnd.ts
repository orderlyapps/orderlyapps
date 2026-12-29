import { addMonths, endOfMonth } from "date-fns";

const MONTHS_SHOWN = 4;

export function getCleaningScheduleEnd(today: Date): Date {
  return endOfMonth(addMonths(today, MONTHS_SHOWN - 1));
}
