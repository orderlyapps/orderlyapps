import { getSupabase } from "../../../database/supabase/context.js";
import { recentWeeksCutoff } from "../../../database/supabase/recent-weeks-cutoff.js";
import type { CleanMajor } from "../schemas/clean-major.js";

export async function fetchCleaningEntries(table: "clean_major" | "clean_minor") {
  const supabase = getSupabase();
  const cutoff = recentWeeksCutoff();
  const page_size = 1000;
  const entries: CleanMajor[] = [];
  let cursor: CleanMajor | undefined;
  while (true) {
    let query = supabase
      .from(table)
      .select("*")
      .gte("week_id", cutoff)
      .order("week_id", { ascending: true })
      .order("congregation_id", { ascending: true });
    if (cursor) {
      query = query.or(
        `week_id.gt.${cursor.week_id},and(week_id.eq.${cursor.week_id},congregation_id.gt.${cursor.congregation_id})`,
      );
    }
    const { data, error } = await query.range(0, page_size - 1);
    if (error) throw error;
    entries.push(...(data ?? []));
    if (!data || data.length < page_size) return entries;
    cursor = data[data.length - 1];
  }
}
