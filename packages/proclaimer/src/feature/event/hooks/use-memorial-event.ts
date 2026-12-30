import { useLiveQuery } from "@tanstack/react-db";
import { eventCollection } from "../collections/event.ts";
import type { EventRow } from "../schemas/event.ts";
import { useStoredCongregation } from "@amodeo/proclaimer/feature/congregation";

function weekBounds(week_id: string): { start: string; end: string } {
  const [year, month, day] = week_id.split("-").map(Number);
  const start = new Date(year, month - 1, day);
  const end = new Date(year, month - 1, day + 6);
  const iso = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  return { start: iso(start), end: iso(end) };
}

/** True when the event overlaps the Mon–Sun week containing `week_id`
 *  (multi-day events span start_date..end_date). */
function isEventInWeek(event: EventRow, week_id: string): boolean {
  const { start, end } = weekBounds(week_id);
  const event_start = event.start_date.slice(0, 10);
  const event_end = (event.end_date ?? event.start_date).slice(0, 10);
  return event_start <= end && event_end >= start;
}

export function useMemorialEvent(week_id: string) {
  const congregation_id = useStoredCongregation()?.id;
  const { data: events } = useLiveQuery((q) => q.from({ e: eventCollection }));

  const event = events?.find(
    (e) =>
      e.type === "memorial" && e.congregation_id === congregation_id && isEventInWeek(e, week_id),
  );

  return { event, is_loading: events === undefined };
}
