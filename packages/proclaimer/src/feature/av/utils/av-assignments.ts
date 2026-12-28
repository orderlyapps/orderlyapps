import type { Publisher } from "@amodeo/proclaimer/feature/publisher";
import {
  avAssignmentIDs,
  avAssignmentLabels,
  type AvAssignmentID,
} from "../schemas/av-assignment.ts";
import { avParticipationTypes, type AvParticipationType } from "./av-participation-type-labels.ts";

export interface AvAssignmentItemInfo {
  id: string;
  title: string;
  subtitle?: string;
  color: string;
}

const avAssignmentIdSet = new Set<string>(avAssignmentIDs);

const avParticipationTypeSet = new Set<string>(avParticipationTypes);

export function avAssignmentItemInfo(assignment_id: string): AvAssignmentItemInfo {
  if (!avAssignmentIdSet.has(assignment_id)) {
    return { id: assignment_id, title: assignment_id.replace(/_/g, " "), color: "medium" };
  }
  const id = assignment_id as AvAssignmentID;
  const microphone_match = id.match(/^microphone_(\d)_/);
  const title = microphone_match
    ? `Microphone ${microphone_match[1]}`
    : (avAssignmentLabels[id] ?? id.replace(/_/g, " "));
  const section =
    id.includes("entrance") || id.includes("auditorium") ? "Attendants" : "Audio & Video";
  const meeting = id.includes("midweek") ? "Midweek" : "Weekend";
  return { id, title, subtitle: `${meeting} ${section}`, color: "medium" };
}

/** participant_id → the AV participation types that publisher is eligible for. */
export function avParticipationTypesByPublisher(
  participations: { participant_id: string; participation_id: string }[],
): Map<string, Set<AvParticipationType>> {
  const by_publisher = new Map<string, Set<AvParticipationType>>();
  for (const participation of participations) {
    if (!avParticipationTypeSet.has(participation.participation_id)) {
      continue;
    }
    const set = by_publisher.get(participation.participant_id) ?? new Set<AvParticipationType>();
    set.add(participation.participation_id as AvParticipationType);
    by_publisher.set(participation.participant_id, set);
  }
  return by_publisher;
}

/** Publishers eligible for an AV role: local, not archived, and flagged in
 *  av_participation for that role. */
export function eligibleAvPublishers(
  publishers: Publisher[],
  participation_types: Map<string, Set<AvParticipationType>>,
  participation_id: AvParticipationType,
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
