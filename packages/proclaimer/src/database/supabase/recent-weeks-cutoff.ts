import { format, startOfWeek, subMonths } from "date-fns";

// Supabase caps responses at 1000 rows, so week-keyed tables are only fetched
// for recent weeks. Returns the earliest week_id ("yyyy-MM-dd" Monday) to fetch.
export function recentWeeksCutoff() {
  return format(startOfWeek(subMonths(new Date(), 9), { weekStartsOn: 1 }), "yyyy-MM-dd");
}
