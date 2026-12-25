import type { Congregation } from "@amodeo/proclaimer/feature/congregation";
import type { Publisher } from "@amodeo/proclaimer/feature/publisher";
import type { Outline } from "../schemas/outline.ts";
import type { SpeakerAssignment } from "../schemas/speaker-assignment.ts";
import type { SpeakerOutline } from "../schemas/speaker-outline.ts";

export interface SelectOption {
  value: string;
  label: string;
}

// Publisher types that can never give a talk.
const NON_SPEAKER_TYPES = new Set(["removed", "inactive"]);

function byName(a: { name?: string }, b: { name?: string }): number {
  return (a.name ?? "").localeCompare(b.name ?? "");
}

/**
 * Congregations a speaker can be selected from for the public talk:
 * the user's own congregation plus placeholder congregations they own
 * (used for visiting speakers), with the own congregation pinned first.
 */
export function speakerCongregations(
  congregations: Congregation[],
  own_congregation_id: string,
): Congregation[] {
  return congregations
    .filter(
      (c) => c.id && (c.id === own_congregation_id || c.congregation_id === own_congregation_id),
    )
    .sort((a, b) => {
      if (a.id === own_congregation_id) return -1;
      if (b.id === own_congregation_id) return 1;
      return byName(a, b);
    });
}

/**
 * Host congregations for an outgoing speaker assignment: every congregation
 * except the user's own. Placeholder congregations — including ones owned by
 * other congregations — are valid hosts.
 */
export function outgoingHostCongregations(
  congregations: Congregation[],
  own_congregation_id: string,
): Congregation[] {
  return congregations.filter((c) => c.id && c.id !== own_congregation_id).sort(byName);
}

/**
 * Publishers eligible to speak at `speaker_congregation_id`:
 * - own congregation: unarchived publishers who are elders / ministerial servants
 * - other (placeholder) congregations: publishers explicitly marked as speakers
 */
export function talkSpeakers(
  publishers: Publisher[],
  speaker_congregation_id: string,
  own_congregation_id: string,
): Publisher[] {
  const is_own_congregation = speaker_congregation_id === own_congregation_id;

  return publishers
    .filter((p) => {
      if (
        !p.id ||
        p.archived_at ||
        p.congregation_id !== speaker_congregation_id ||
        NON_SPEAKER_TYPES.has(p.type) ||
        p.standing === "congregation"
      ) {
        return false;
      }
      return is_own_congregation
        ? p.standing === "elder" || p.standing === "ministerial_servant"
        : p.type === "speaker";
    })
    .sort(
      (a, b) => a.last_name.localeCompare(b.last_name) || a.first_name.localeCompare(b.first_name),
    );
}

/**
 * Outlines linked to a speaker via speaker_outline, joined with the outline
 * table and sorted by outline number.
 */
export function talkOutlineOptions(
  speaker_outlines: SpeakerOutline[],
  outlines: Outline[],
  speaker_id: string | undefined,
): SelectOption[] {
  if (!speaker_id) return [];

  const linked_ids = new Set(
    speaker_outlines
      .filter((so) => so.speaker_id === speaker_id && so.outline_id)
      .map((so) => so.outline_id as string),
  );

  return outlines
    .filter((o) => linked_ids.has(o.id))
    .map((o) => ({
      value: o.id,
      label: [o.id, o.theme].filter(Boolean).join(" — "),
    }))
    .sort(
      (a, b) =>
        a.value.localeCompare(b.value, undefined, { numeric: true }) ||
        a.label.localeCompare(b.label),
    );
}

/**
 * Speaker ids already assigned for a week, optionally excluding the
 * assignment hosted by `exclude_congregation_id` (the row being edited).
 */
export function assignedSpeakerIdsThisWeek(
  assignments: SpeakerAssignment[],
  week_id: string,
  exclude_congregation_id?: string,
): Set<string> {
  return new Set(
    assignments
      .filter((a) => a.week_id === week_id && a.congregation_id !== exclude_congregation_id)
      .map((a) => a.speaker_id),
  );
}
