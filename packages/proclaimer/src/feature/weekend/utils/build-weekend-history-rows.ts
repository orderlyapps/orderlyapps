import { differenceInWeeks, parseISO } from "date-fns";
import type { AvAssignment } from "@amodeo/proclaimer/feature/av";
import { avAssignmentLabels } from "@amodeo/proclaimer/feature/av";
import type { WeekendAssignment } from "../schemas/weekend-assignment.ts";
import { weekendAssignmentLabels } from "../schemas/weekend-assignment.ts";
import type { SpeakerAssignment } from "@amodeo/proclaimer/feature/speaker";
import {
  midweekMeetingParticipationTypeLabels,
  participationTypeMap,
} from "@amodeo/proclaimer/feature/midweek-meeting";
import type { MidweekStatAssignment, WeekendStatMeeting } from "./weekend-assignments.ts";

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

/** Past (most recent 5, chronological), This Week, and Future rows for the
 *  publisher's assignments in the given meeting's scope: weekend scope covers
 *  weekend roles, the public talk, and weekend AV duties; midweek scope
 *  covers midweek meeting assignments and midweek AV duties. */
export function buildWeekendHistoryRows({
  publisher_id,
  week_id,
  meeting,
  weekend_assignments = [],
  speaker_assignments = [],
  av_assignments = [],
  midweek_assignments = [],
}: {
  publisher_id: string;
  week_id: string;
  meeting: WeekendStatMeeting;
  weekend_assignments?: WeekendAssignment[];
  speaker_assignments?: SpeakerAssignment[];
  av_assignments?: AvAssignment[];
  midweek_assignments?: MidweekStatAssignment[];
}): WeekendAssignmentHistorySections {
  const rows: WeekendAssignmentRow[] = [];
  const seen = new Set<string>();

  function push(assignment_week_id: string, label: string) {
    const key = `${assignment_week_id}|${label}`;
    if (seen.has(key)) {
      return;
    }
    seen.add(key);
    rows.push({
      week_id: assignment_week_id,
      label,
      weeks_away: weeksAway(assignment_week_id, week_id),
      is_future: assignment_week_id > week_id,
      is_current: assignment_week_id === week_id,
    });
  }

  if (meeting === "weekend") {
    for (const a of weekend_assignments) {
      if (a.participant_id !== publisher_id) continue;
      push(a.week_id, `${weekendAssignmentLabels[a.assignment_id] ?? a.assignment_id} (Weekend)`);
    }

    for (const a of speaker_assignments) {
      if (a.speaker_id !== publisher_id) continue;
      push(a.week_id, "Public Talk (Weekend)");
    }
  } else {
    for (const a of midweek_assignments) {
      if (a.participant_id !== publisher_id) continue;
      const type = participationTypeMap[a.assignment_id];
      const type_label = type ? midweekMeetingParticipationTypeLabels[type] : undefined;
      push(a.week_id, `${type_label ?? a.assignment_id} (Midweek)`);
    }
  }

  const av_suffix = meeting === "midweek" ? "_midweek" : "_weekend";
  const av_meeting_label = meeting === "midweek" ? "Midweek AV" : "Weekend AV";
  for (const a of av_assignments) {
    if (a.participant_id !== publisher_id) continue;
    if (!a.assignment_id.endsWith(av_suffix)) continue;
    push(
      a.week_id,
      `${avAssignmentLabels[a.assignment_id] ?? a.assignment_id} (${av_meeting_label})`,
    );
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
