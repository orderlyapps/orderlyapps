import { differenceInWeeks, parseISO } from "date-fns";
import type { AvAssignment } from "@amodeo/proclaimer/feature/av";
import { avAssignmentLabels } from "@amodeo/proclaimer/feature/av";
import type { WeekendAssignment } from "../schemas/weekend-assignment.ts";
import { weekendAssignmentLabels } from "../schemas/weekend-assignment.ts";
import type { SpeakerAssignment } from "@amodeo/proclaimer/feature/speaker";

export interface WeekendAssignmentRow {
  week_id: string;
  label: string;
  weeks_away: number;
  is_future: boolean;
  is_current: boolean;
}

export interface WeekendAssignmentHistorySections {
  past: WeekendAssignmentRow[];
  current: WeekendAssignmentRow[];
  future: WeekendAssignmentRow[];
}

function weeksAway(week_id: string, current_week_id: string): number {
  return Math.abs(differenceInWeeks(parseISO(week_id), parseISO(current_week_id)));
}

/** Past (most recent 5, chronological), This Week, and Future rows across the
 *  publisher's weekend, speaker, and AV assignments. */
export function buildWeekendHistoryRows(
  publisher_id: string,
  week_id: string,
  weekend_assignments: WeekendAssignment[],
  speaker_assignments: SpeakerAssignment[],
  av_assignments: AvAssignment[],
): WeekendAssignmentHistorySections {
  const rows: WeekendAssignmentRow[] = [];

  for (const a of weekend_assignments) {
    if (a.participant_id !== publisher_id) continue;
    rows.push({
      week_id: a.week_id,
      label: `${weekendAssignmentLabels[a.assignment_id] ?? a.assignment_id} (Weekend)`,
      weeks_away: weeksAway(a.week_id, week_id),
      is_future: a.week_id > week_id,
      is_current: a.week_id === week_id,
    });
  }

  for (const a of speaker_assignments) {
    if (a.speaker_id !== publisher_id) continue;
    rows.push({
      week_id: a.week_id,
      label: "Public Talk (Weekend)",
      weeks_away: weeksAway(a.week_id, week_id),
      is_future: a.week_id > week_id,
      is_current: a.week_id === week_id,
    });
  }

  for (const a of av_assignments) {
    if (a.participant_id !== publisher_id) continue;
    const meeting_label = a.assignment_id.includes("midweek") ? "Midweek AV" : "Weekend AV";
    rows.push({
      week_id: a.week_id,
      label: `${avAssignmentLabels[a.assignment_id] ?? a.assignment_id} (${meeting_label})`,
      weeks_away: weeksAway(a.week_id, week_id),
      is_future: a.week_id > week_id,
      is_current: a.week_id === week_id,
    });
  }

  const past = rows
    .filter((r) => r.week_id < week_id)
    .sort((a, b) => b.week_id.localeCompare(a.week_id))
    .slice(0, 5)
    .reverse();

  const current = rows.filter((r) => r.week_id === week_id);

  const future = rows
    .filter((r) => r.week_id > week_id)
    .sort((a, b) => a.week_id.localeCompare(b.week_id));

  return { past, current, future };
}
