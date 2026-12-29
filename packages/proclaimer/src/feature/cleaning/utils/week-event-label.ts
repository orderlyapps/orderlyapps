import type { EventRow } from "@amodeo/proclaimer/feature/event";

const EVENT_LABELS: Partial<Record<EventRow["type"], string>> = {
  circuit_assembly: "Circuit Assembly",
  convention: "Convention",
};

function getWeekEnd(week_id: string): string {
  const [year, month, day] = week_id.split("-").map(Number);
  const end = new Date(year, month - 1, day + 6);
  const y = end.getFullYear();
  const m = String(end.getMonth() + 1).padStart(2, "0");
  const d = String(end.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

// Compare ISO date strings directly to avoid timezone issues from Date parsing,
// and treat multi-day events as spanning start_date..end_date.
function eventOverlapsWeek(event: EventRow, week_id: string): boolean {
  const eventStart = event.start_date.slice(0, 10);
  const eventEnd = (event.end_date ?? event.start_date).slice(0, 10);
  return eventStart <= getWeekEnd(week_id) && eventEnd >= week_id;
}

export function getWeekEventLabel(events: EventRow[] | undefined, week_id: string): string | null {
  if (!events?.length) return null;
  const labels = new Set<string>();
  for (const event of events) {
    const label = EVENT_LABELS[event.type];
    if (label && eventOverlapsWeek(event, week_id)) {
      labels.add(label);
    }
  }
  return labels.size > 0 ? [...labels].join(" & ") : null;
}
