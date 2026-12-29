import { differenceInWeeks, parseISO } from "date-fns";
import type { MidweekMeetingAssignment } from "../../../../../../../schemas/midweek-meeting-assignment.ts";
import type { ParticipationType } from "../../utils/participation-type-map.ts";
import { participationAssignmentIds } from "./participation-assignment-ids.ts";

export interface PublisherStats {
  publisher_id: string;
  weeks_away_closest: number | null;
  weeks_away_same_type: number | null;
}

function closestWeeksAway(week_ids: string[] | undefined, current_week_id: string): number | null {
  const current_date = parseISO(current_week_id);
  let closest: number | null = null;

  for (const week_id of week_ids ?? []) {
    if (week_id === current_week_id) continue;
    const weeks_away = Math.abs(differenceInWeeks(parseISO(week_id), current_date));
    if (closest === null || weeks_away < closest) {
      closest = weeks_away;
    }
  }

  return closest;
}

export function computeStats(
  assignments: MidweekMeetingAssignment[],
  participation_type: ParticipationType,
  current_week_id: string,
  stat_participation_types?: ParticipationType[],
): Map<string, PublisherStats> {
  const types_for_stats = stat_participation_types ?? [participation_type];
  const any_ids = new Set<string>();
  for (const type of types_for_stats) {
    for (const id of participationAssignmentIds[type]) {
      any_ids.add(id);
    }
  }
  const same_type_ids = new Set<string>(participationAssignmentIds[participation_type] ?? []);

  const any_week_ids = new Map<string, string[]>();
  const same_type_week_ids = new Map<string, string[]>();
  for (const assignment of assignments) {
    if (any_ids.has(assignment.assignment_id)) {
      const weeks = any_week_ids.get(assignment.participant_id) ?? [];
      weeks.push(assignment.week_id);
      any_week_ids.set(assignment.participant_id, weeks);
    }
    if (same_type_ids.has(assignment.assignment_id)) {
      const weeks = same_type_week_ids.get(assignment.participant_id) ?? [];
      weeks.push(assignment.week_id);
      same_type_week_ids.set(assignment.participant_id, weeks);
    }
  }

  const stats = new Map<string, PublisherStats>();
  for (const publisher_id of new Set([...any_week_ids.keys(), ...same_type_week_ids.keys()])) {
    stats.set(publisher_id, {
      publisher_id,
      weeks_away_closest: closestWeeksAway(any_week_ids.get(publisher_id), current_week_id),
      weeks_away_same_type: closestWeeksAway(same_type_week_ids.get(publisher_id), current_week_id),
    });
  }

  return stats;
}
