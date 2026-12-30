import { parseLocalDate } from "@amodeo/proclaimer/util/date/getTheocraticWeekLabel";
import type { EventRow } from "../schemas/event.ts";

/** Day-of-week (0 = Sunday ... 6 = Saturday) of the event's start date.
 *  Null when the date can't be parsed. */
function startDayOfWeek(event: EventRow): number | null {
  const day = event.start_date?.slice(0, 10) ?? "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) {
    return null;
  }
  return parseLocalDate(day).getDay();
}

/** True when the memorial's date falls on a weekday (Mon–Fri), i.e. it
 *  coincides with the midweek meeting rather than the weekend meeting. */
export function isMemorialOnMidweek(event: EventRow): boolean {
  if (event.type !== "memorial") {
    return false;
  }
  const day = startDayOfWeek(event);
  return day !== null && day >= 1 && day <= 5;
}

/** True when the memorial's date falls on a weekend day (Sat–Sun). */
export function isMemorialOnWeekend(event: EventRow): boolean {
  if (event.type !== "memorial") {
    return false;
  }
  const day = startDayOfWeek(event);
  return day === 0 || day === 6;
}
