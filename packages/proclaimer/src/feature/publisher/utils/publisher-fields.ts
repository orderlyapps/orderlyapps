import type { Publisher } from "../schemas/publisher.ts";
import { getPublisherDisplayName } from "./publisher-name.ts";

export function isArchived(publisher: Publisher): boolean {
  return publisher.archived_at != null;
}

export function isRemoved(publisher: Publisher): boolean {
  return publisher.type === "removed";
}

const STANDING_LABELS: Record<Publisher["standing"], string> = {
  elder: "Elder",
  ministerial_servant: "Ministerial Servant",
  publisher: "Publisher",
  unbaptised_publisher: "Unbaptised Publisher",
  associate: "Associate",
  congregation: "Congregation",
};

export function publisherStandingLabel(publisher: Publisher): string {
  return STANDING_LABELS[publisher.standing];
}

export function publisherStandingOptions(): { value: string; label: string }[] {
  return Object.entries(STANDING_LABELS).map(([value, label]) => ({ value, label }));
}

const TYPE_LABELS: Record<Publisher["type"], string> = {
  publisher: "Publisher",
  regular_pioneer: "Regular Pioneer",
  special_pioneer: "Special Pioneer",
  continuous_auxiliary: "Continuous Auxiliary",
  inactive: "Inactive",
  speaker: "Speaker",
  associate: "Associate",
  removed: "Removed",
  circuit_overseer: "Circuit Overseer",
};

export function publisherTypeLabel(publisher: Publisher): string {
  return TYPE_LABELS[publisher.type];
}

export function publisherTypeOptions(): { value: string; label: string }[] {
  return Object.entries(TYPE_LABELS).map(([value, label]) => ({ value, label }));
}

export const GENDER_LABELS: Record<Publisher["gender"], string> = {
  male: "Male",
  female: "Female",
};

export function publisherGenderOptions(): { value: string; label: string }[] {
  return Object.entries(GENDER_LABELS).map(([value, label]) => ({ value, label }));
}

/**
 * Display name for the publisher's family head. A family head's `family_id`
 * points at their own row, so they resolve to themselves.
 */
export function familyHeadLabel(publisher: Publisher, publishers: Publisher[]): string {
  if (!publisher.family_id) {
    return "None";
  }
  const head = publishers.find((p) => p.id === publisher.family_id);
  return head ? getPublisherDisplayName(head) : "Unknown";
}

/**
 * Publishers that may be picked as `publisher`'s family head: existing heads
 * (a head's `family_id` points at their own row, `removed` rows excluded), the
 * publisher themselves so they can become their family's head, and the
 * currently assigned head so the selection stays visible.
 */
export function familyHeadOptions(publisher: Publisher, publishers: Publisher[]): Publisher[] {
  return publishers.filter(
    (p) =>
      p.id === publisher.id ||
      p.id === publisher.family_id ||
      (typeof p.id === "string" && p.id === p.family_id && !isRemoved(p)),
  );
}
