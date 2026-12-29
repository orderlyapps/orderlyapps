import { and, eq, gte, inArray, useLiveQuery } from "@tanstack/react-db";
import { format, startOfWeek } from "date-fns";
import { avAssignmentCollection } from "@amodeo/proclaimer/feature/av";
import { weekendAssignmentCollection } from "@amodeo/proclaimer/feature/weekend";
import { speakerAssignmentCollection } from "@amodeo/proclaimer/feature/speaker";
import { cleanMajorCollection, cleanMinorCollection } from "@amodeo/proclaimer/feature/cleaning";
import {
  midweekMeetingAssignmentCollection,
  midweekMeetingDataCollection,
  getMeetingParts,
} from "@amodeo/proclaimer/feature/midweek-meeting";
import type { MidweekMeetingAssignment } from "@amodeo/proclaimer/feature/midweek-meeting";
import type { MidweekMeetingData } from "@amodeo/proclaimer/feature/midweek-meeting";
import { publisherCollection, getPublisherDisplayName } from "@amodeo/proclaimer/feature/publisher";
import type { Publisher } from "@amodeo/proclaimer/feature/publisher";
import {
  eventCollection,
  groupUpcomingEvents,
  type EventGroup,
  type EventRow,
} from "@amodeo/proclaimer/feature/event";
import {
  congregationCollection,
  useStoredCongregation,
  type Congregation,
} from "@amodeo/proclaimer/feature/congregation";
import type { AssignmentType } from "./useAssignments.ts";
import { getAssignmentLabel } from "./useAssignments.ts";

export type AssignmentPdfEntry = {
  id: string;
  type: AssignmentType;
  week_id: string;
  label: string;
  publisher_id: string;
  publisher_name: string;
};

export type AssignmentPdfDataOptions = {
  /** Publisher ids whose participant assignments should be included. */
  publisher_ids: string[];
  /** Cleaning group ids whose major/minor assignments should be included. */
  group_ids: string[];
  /** Display names for publishers in each cleaning group (used to attribute
   * cleaning entries, which are assigned per group rather than per person). */
  group_member_names?: Record<string, string>;
  enabled?: boolean;
};

const PIONEER_ONLY_EVENT_TYPE = "pioneer_meeting";

export function useAssignmentPdfData({
  publisher_ids,
  group_ids,
  group_member_names = {},
  enabled = true,
}: AssignmentPdfDataOptions): {
  entries: AssignmentPdfEntry[];
  event_groups: EventGroup[];
  is_loading: boolean;
} {
  const congregation = useStoredCongregation();
  const congregation_id = congregation?.id ?? "";
  const today_str = format(startOfWeek(new Date(), { weekStartsOn: 1 }), "yyyy-MM-dd");

  const ids = [...new Set(publisher_ids.filter(Boolean))];
  const groups = [...new Set(group_ids.filter(Boolean))];
  const has_publishers = enabled && ids.length > 0;
  const has_groups = enabled && groups.length > 0;
  const ids_key = ids.join(",");
  const groups_key = groups.join(",");

  const { data: av, isLoading: isLoadingAv } = useLiveQuery(
    (q) =>
      congregation_id && has_publishers
        ? q
            .from({ a: avAssignmentCollection })
            .where(({ a }) =>
              and(
                eq(a.congregation_id, congregation_id),
                inArray(a.participant_id, ids),
                gte(a.week_id, today_str),
              ),
            )
            .orderBy(({ a }) => a.week_id)
        : undefined,
    [congregation_id, has_publishers, ids_key, today_str],
  );

  const { data: weekend, isLoading: isLoadingWeekend } = useLiveQuery(
    (q) =>
      congregation_id && has_publishers
        ? q
            .from({ a: weekendAssignmentCollection })
            .where(({ a }) =>
              and(
                eq(a.congregation_id, congregation_id),
                inArray(a.participant_id, ids),
                gte(a.week_id, today_str),
              ),
            )
            .orderBy(({ a }) => a.week_id)
        : undefined,
    [congregation_id, has_publishers, ids_key, today_str],
  );

  // Speaker assignments are not filtered by congregation_id: outgoing engagements
  // store the visited congregation's id, and speaker_id is globally unique.
  const { data: speaker, isLoading: isLoadingSpeaker } = useLiveQuery(
    (q) =>
      has_publishers
        ? q
            .from({ a: speakerAssignmentCollection })
            .where(({ a }) => and(inArray(a.speaker_id, ids), gte(a.week_id, today_str)))
            .orderBy(({ a }) => a.week_id)
        : undefined,
    [has_publishers, ids_key, today_str],
  );

  const { data: congregations, isLoading: isLoadingCongregations } = useLiveQuery(
    (q) => (enabled && has_publishers ? q.from({ c: congregationCollection }) : undefined),
    [enabled, has_publishers],
  );

  const { data: cleanMajor, isLoading: isLoadingCleanMajor } = useLiveQuery(
    (q) =>
      congregation_id && has_groups
        ? q
            .from({ a: cleanMajorCollection })
            .where(({ a }) =>
              and(
                eq(a.congregation_id, congregation_id),
                inArray(a.group_id, groups),
                gte(a.week_id, today_str),
              ),
            )
            .orderBy(({ a }) => a.week_id)
        : undefined,
    [congregation_id, has_groups, groups_key, today_str],
  );

  const { data: cleanMinor, isLoading: isLoadingCleanMinor } = useLiveQuery(
    (q) =>
      congregation_id && has_groups
        ? q
            .from({ a: cleanMinorCollection })
            .where(({ a }) =>
              and(
                eq(a.congregation_id, congregation_id),
                inArray(a.group_id, groups),
                gte(a.week_id, today_str),
              ),
            )
            .orderBy(({ a }) => a.week_id)
        : undefined,
    [congregation_id, has_groups, groups_key, today_str],
  );

  const { data: midweekAssignments, isLoading: isLoadingMidweekAssignments } = useLiveQuery(
    (q) =>
      congregation_id && has_publishers
        ? q
            .from({ a: midweekMeetingAssignmentCollection })
            .where(({ a }) =>
              and(
                eq(a.congregation_id, congregation_id),
                inArray(a.participant_id, ids),
                gte(a.week_id, today_str),
              ),
            )
            .orderBy(({ a }) => a.week_id)
        : undefined,
    [congregation_id, has_publishers, ids_key, today_str],
  );

  const midweek_week_ids = [
    ...new Set(
      ((midweekAssignments as MidweekMeetingAssignment[] | undefined) ?? []).map((a) => a.week_id),
    ),
  ].sort();
  const midweek_week_ids_key = midweek_week_ids.join(",");
  const has_midweek_weeks = midweek_week_ids.length > 0;

  const { data: midweekMeetingData, isLoading: isLoadingMidweekData } = useLiveQuery(
    (q) =>
      has_midweek_weeks
        ? q
            .from({ m: midweekMeetingDataCollection })
            .where(({ m }) => inArray(m.week_id, midweek_week_ids))
        : undefined,
    [midweek_week_ids_key],
  );

  const { data: midweekWeekAssignments, isLoading: isLoadingMidweekWeekAssignments } = useLiveQuery(
    (q) =>
      congregation_id && has_midweek_weeks
        ? q
            .from({ a: midweekMeetingAssignmentCollection })
            .where(({ a }) =>
              and(eq(a.congregation_id, congregation_id), inArray(a.week_id, midweek_week_ids)),
            )
        : undefined,
    [congregation_id, midweek_week_ids_key],
  );

  const { data: publishers, isLoading: isLoadingPublishers } = useLiveQuery(
    (q) => (enabled ? q.from({ p: publisherCollection }) : undefined),
    [enabled],
  );

  const { data: events, isLoading: isLoadingEvents } = useLiveQuery(
    (q) =>
      congregation_id && enabled
        ? q
            .from({ e: eventCollection })
            .where(({ e }) => eq(e.congregation_id, congregation_id))
            .orderBy(({ e }) => e.start_date)
        : undefined,
    [congregation_id, enabled],
  );

  const publisher_map = new Map<string, Publisher>();
  for (const p of (publishers as Publisher[] | undefined) ?? []) {
    if (p.id) publisher_map.set(p.id, p);
  }

  const publisher_name = (publisher_id: string): string => {
    const p = publisher_map.get(publisher_id);
    return p ? getPublisherDisplayName(p, "first_last") : "";
  };

  const congregation_map = new Map<string, Congregation>();
  for (const c of (congregations as Congregation[] | undefined) ?? []) {
    if (c.id) congregation_map.set(c.id, c);
  }

  const speaker_label = (a: { congregation_id: string }): string => {
    const base = getAssignmentLabel("speaker");
    if (congregation_id && a.congregation_id && a.congregation_id !== congregation_id) {
      const name = congregation_map.get(a.congregation_id)?.name;
      if (name) return `${base} (${name})`;
    }
    return base;
  };

  const midweek_label = (a: MidweekMeetingAssignment): string => {
    const week_data = (midweekMeetingData as MidweekMeetingData[] | undefined)?.find(
      (m) => m.week_id === a.week_id,
    );
    const week_assignments = (
      midweekWeekAssignments as MidweekMeetingAssignment[] | undefined
    )?.filter((x) => x.week_id === a.week_id);
    const show_school_2 = week_assignments?.some((x) => x.assignment_id === "chairman_2") ?? false;
    const parts = week_data ? getMeetingParts(week_data, week_assignments, show_school_2) : [];
    const part = parts.find((p) => p.assignmentId === a.assignment_id);
    const fallback = a.assignment_id.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
    const base_label = part?.title ?? fallback;
    return a.assignment_id === "chairman_1" ? `${base_label} (Midweek)` : base_label;
  };

  const cleaning_entry = (
    week_id: string,
    type: "clean-major" | "clean-minor",
    group_id: string,
  ): AssignmentPdfEntry => ({
    id: `${week_id}-${type}`,
    type,
    week_id,
    label: getAssignmentLabel(type),
    publisher_id: "",
    publisher_name: group_member_names[group_id] ?? "",
  });

  const entries: AssignmentPdfEntry[] = [
    ...(
      (av as { participant_id: string; assignment_id: string; week_id: string }[] | undefined) ?? []
    ).map((a) => ({
      id: `${a.week_id}-av-${a.assignment_id}`,
      type: "av" as const,
      week_id: a.week_id,
      label: getAssignmentLabel("av", a.assignment_id),
      publisher_id: a.participant_id,
      publisher_name: publisher_name(a.participant_id),
    })),
    ...((midweekAssignments as MidweekMeetingAssignment[] | undefined) ?? []).map((a) => ({
      id: `${a.week_id}-midweek-${a.assignment_id}`,
      type: "midweek" as const,
      week_id: a.week_id,
      label: midweek_label(a),
      publisher_id: a.participant_id,
      publisher_name: publisher_name(a.participant_id),
    })),
    ...(
      (weekend as
        | { participant_id: string; assignment_id: string; week_id: string }[]
        | undefined) ?? []
    ).map((a) => ({
      id: `${a.week_id}-weekend-${a.assignment_id}`,
      type: "weekend" as const,
      week_id: a.week_id,
      label: getAssignmentLabel("weekend", a.assignment_id),
      publisher_id: a.participant_id,
      publisher_name: publisher_name(a.participant_id),
    })),
    ...(
      (speaker as { speaker_id: string; week_id: string; congregation_id: string }[] | undefined) ??
      []
    ).map((a) => ({
      id: `${a.week_id}-speaker-${a.congregation_id}`,
      type: "speaker" as const,
      week_id: a.week_id,
      label: speaker_label(a),
      publisher_id: a.speaker_id,
      publisher_name: publisher_name(a.speaker_id),
    })),
    ...((cleanMajor as { week_id: string; group_id: string }[] | undefined) ?? []).map((a) =>
      cleaning_entry(a.week_id, "clean-major", a.group_id),
    ),
    ...((cleanMinor as { week_id: string; group_id: string }[] | undefined) ?? []).map((a) =>
      cleaning_entry(a.week_id, "clean-minor", a.group_id),
    ),
  ].sort((a, b) => a.week_id.localeCompare(b.week_id));

  const event_groups = groupUpcomingEvents(
    ((events as EventRow[] | undefined) ?? []).filter((e) => e.type !== PIONEER_ONLY_EVENT_TYPE),
  );

  const is_loading =
    isLoadingAv ||
    isLoadingWeekend ||
    isLoadingSpeaker ||
    isLoadingCleanMajor ||
    isLoadingCleanMinor ||
    isLoadingMidweekAssignments ||
    (has_publishers && isLoadingCongregations) ||
    (has_midweek_weeks && (isLoadingMidweekData || isLoadingMidweekWeekAssignments)) ||
    isLoadingPublishers ||
    isLoadingEvents;

  return { entries, event_groups, is_loading };
}
