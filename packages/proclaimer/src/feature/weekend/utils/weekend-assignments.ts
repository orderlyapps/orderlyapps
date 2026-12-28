import { differenceInWeeks, parseISO } from "date-fns";
import type { Publisher } from "@amodeo/proclaimer/feature/publisher";
import { getPublisherDisplayName } from "@amodeo/proclaimer/feature/publisher";
import {
  avParticipationTypeLabels,
  avParticipationTypeMap,
  avParticipationTypes,
  type AvAssignment,
  type AvParticipationType,
} from "@amodeo/proclaimer/feature/av";
import type { SpeakerAssignment } from "@amodeo/proclaimer/feature/speaker";
import {
  weekendAssignmentIDs,
  weekendAssignmentLabels,
  type WeekendAssignment,
  type WeekendAssignmentID,
} from "../schemas/weekend-assignment.ts";
import type { WeekendParticipation } from "../schemas/weekend-participation.ts";

export type WeekendSortBy = "same_type" | "any";

/** A role a publisher can be statistically tracked for: a weekend meeting
 *  role, the public talk, or an AV/attendant duty. */
export type WeekendStatType = WeekendAssignmentID | "public_talk" | AvParticipationType;

export const weekendStatTypeLabels: Record<WeekendStatType, string> = {
  ...weekendAssignmentLabels,
  public_talk: "Public Talk",
  ...avParticipationTypeLabels,
} as Record<WeekendStatType, string>;

export const weekendStatTypes = [
  ...weekendAssignmentIDs,
  "public_talk",
  ...avParticipationTypes,
] as WeekendStatType[];

export interface WeekendAssignmentStats {
  publisher_id: string;
  /** Whole weeks between the current week and the publisher's nearest
   *  assignment (past or future) of the tracked stat types. */
  weeks_away_closest: number | null;
  /** Whole weeks between the current week and the publisher's nearest
   *  weekend assignment of the exact role being assigned. */
  weeks_away_same_type: number | null;
}

/** A single assignment occurrence normalized to a stat type. */
export interface WeekendStatEvent {
  participant_id: string;
  stat_type: WeekendStatType;
  week_id: string;
}

const weekendAssignmentIdSet = new Set<string>(weekendAssignmentIDs);

/** participant_id → the weekend participation ids that publisher is eligible for. */
export function weekendParticipationTypesByPublisher(
  participations: WeekendParticipation[],
): Map<string, Set<WeekendAssignmentID>> {
  const by_publisher = new Map<string, Set<WeekendAssignmentID>>();
  for (const participation of participations) {
    if (!weekendAssignmentIdSet.has(participation.participation_id)) {
      continue;
    }
    const set = by_publisher.get(participation.participant_id) ?? new Set<WeekendAssignmentID>();
    set.add(participation.participation_id as WeekendAssignmentID);
    by_publisher.set(participation.participant_id, set);
  }
  return by_publisher;
}

/** Normalize weekend, speaker, and AV assignments into stat events. Speaker
 *  assignments count wherever the talk was given; AV assignments are scoped
 *  to the given congregation. */
export function buildWeekendStatEvents({
  weekend_assignments,
  speaker_assignments,
  av_assignments,
  congregation_id,
}: {
  weekend_assignments: WeekendAssignment[];
  speaker_assignments: SpeakerAssignment[];
  av_assignments: AvAssignment[];
  congregation_id?: string;
}): WeekendStatEvent[] {
  const events: WeekendStatEvent[] = [];

  for (const assignment of weekend_assignments) {
    if (!weekendAssignmentIdSet.has(assignment.assignment_id)) {
      continue;
    }
    events.push({
      participant_id: assignment.participant_id,
      stat_type: assignment.assignment_id as WeekendAssignmentID,
      week_id: assignment.week_id,
    });
  }

  for (const assignment of speaker_assignments) {
    events.push({
      participant_id: assignment.speaker_id,
      stat_type: "public_talk",
      week_id: assignment.week_id,
    });
  }

  for (const assignment of av_assignments) {
    if (congregation_id && assignment.congregation_id !== congregation_id) {
      continue;
    }
    const stat_type = avParticipationTypeMap[assignment.assignment_id];
    if (!stat_type) {
      continue;
    }
    events.push({
      participant_id: assignment.participant_id,
      stat_type,
      week_id: assignment.week_id,
    });
  }

  return events;
}

function closestWeeksAway(week_ids: string[] | undefined, current_week_id: string): number | null {
  let closest: number | null = null;
  for (const week_id of week_ids ?? []) {
    // An assignment in the current week doesn't count toward "weeks away".
    if (week_id === current_week_id) {
      continue;
    }
    const weeks_away = Math.abs(differenceInWeeks(parseISO(week_id), parseISO(current_week_id)));
    if (closest === null || weeks_away < closest) {
      closest = weeks_away;
    }
  }
  return closest;
}

/** Weeks-away stats per publisher. `weeks_away_closest` covers the stat types
 *  selected for the "Any" stat; `weeks_away_same_type` covers the exact weekend
 *  role being assigned. */
export function computeWeekendAssignmentStats(
  events: WeekendStatEvent[],
  current_week_id: string,
  participation_id: WeekendStatType,
  stat_types: readonly WeekendStatType[] = weekendStatTypes,
): Map<string, WeekendAssignmentStats> {
  const stat_ids = new Set<string>(stat_types);
  const any_week_ids = new Map<string, string[]>();
  const same_type_week_ids = new Map<string, string[]>();

  for (const event of events) {
    if (event.week_id === current_week_id) {
      continue;
    }
    if (stat_ids.has(event.stat_type)) {
      const list = any_week_ids.get(event.participant_id) ?? [];
      list.push(event.week_id);
      any_week_ids.set(event.participant_id, list);
    }
    if (event.stat_type === participation_id) {
      const list = same_type_week_ids.get(event.participant_id) ?? [];
      list.push(event.week_id);
      same_type_week_ids.set(event.participant_id, list);
    }
  }

  const stats = new Map<string, WeekendAssignmentStats>();
  for (const publisher_id of new Set([...any_week_ids.keys(), ...same_type_week_ids.keys()])) {
    stats.set(publisher_id, {
      publisher_id,
      weeks_away_closest: closestWeeksAway(any_week_ids.get(publisher_id), current_week_id),
      weeks_away_same_type: closestWeeksAway(same_type_week_ids.get(publisher_id), current_week_id),
    });
  }
  return stats;
}

export function weekendStatLabelFor(
  publisher_id: string | undefined,
  stats: Map<string, WeekendAssignmentStats>,
): string | undefined {
  if (!publisher_id) {
    return undefined;
  }
  const weeks_away = stats.get(publisher_id)?.weeks_away_closest;
  return weeks_away != null ? `${weeks_away}w` : undefined;
}

export function weekendSameTypeStatLabelFor(
  publisher_id: string | undefined,
  stats: Map<string, WeekendAssignmentStats>,
): string | undefined {
  if (!publisher_id) {
    return undefined;
  }
  const weeks_away = stats.get(publisher_id)?.weeks_away_same_type;
  return weeks_away != null ? `${weeks_away}w` : undefined;
}

/** Longest time since the selected assignment stat first, then alphabetically. */
export function sortWeekendPublishersByStats(
  publishers: Publisher[],
  stats: Map<string, WeekendAssignmentStats>,
  sort_by: WeekendSortBy = "any",
): Publisher[] {
  const stat_key = sort_by === "same_type" ? "weeks_away_same_type" : "weeks_away_closest";
  return [...publishers].sort((a, b) => {
    const va = (a.id ? stats.get(a.id)?.[stat_key] : null) ?? -1;
    const vb = (b.id ? stats.get(b.id)?.[stat_key] : null) ?? -1;
    if (va === -1 && vb === -1) {
      return getPublisherDisplayName(a).localeCompare(getPublisherDisplayName(b));
    }
    if (va === -1) {
      return -1;
    }
    if (vb === -1) {
      return 1;
    }
    if (vb !== va) {
      return vb - va;
    }
    return getPublisherDisplayName(a).localeCompare(getPublisherDisplayName(b));
  });
}

/** Publishers eligible for a weekend role: local, not archived, and flagged in
 *  weekend_participation for that role. */
export function eligibleWeekendPublishers(
  publishers: Publisher[],
  participation_types: Map<string, Set<WeekendAssignmentID>>,
  participation_id: WeekendAssignmentID,
  congregation_id?: string,
): Publisher[] {
  return publishers.filter((publisher) => {
    if (!publisher.id || publisher.archived_at) {
      return false;
    }
    if (congregation_id && publisher.congregation_id !== congregation_id) {
      return false;
    }
    return participation_types.get(publisher.id)?.has(participation_id) ?? false;
  });
}

export interface WeekendAssignmentItemInfo {
  id: string;
  title: string;
  subtitle?: string;
  color: string;
}

export function weekendAssignmentItemInfo(assignment_id: string): WeekendAssignmentItemInfo {
  if (assignment_id === "chairman") {
    return {
      id: assignment_id,
      title: "Chairman",
      subtitle: "Weekend Meeting",
      color: "medium",
    };
  }
  if (assignment_id === "reader") {
    return {
      id: assignment_id,
      title: "Watchtower Reader",
      subtitle: "Weekend Meeting",
      color: "medium",
    };
  }
  return { id: assignment_id, title: assignment_id.replace(/_/g, " "), color: "medium" };
}
