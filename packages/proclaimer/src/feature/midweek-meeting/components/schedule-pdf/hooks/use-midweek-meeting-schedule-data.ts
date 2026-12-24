import { and, gte, lte, eq, useLiveQuery } from "@tanstack/react-db";
import { format } from "date-fns";
import { midweekMeetingDataCollection } from "../../../collections/midweek-meeting-data.ts";
import { midweekMeetingAssignmentCollection } from "../../../collections/midweek-meeting-assignment.ts";
import { publisherCollection, type Publisher } from "@amodeo/proclaimer/feature/publisher";
import { useStoredCongregation } from "@amodeo/proclaimer/feature/congregation";
import { eventCollection, type EventRow } from "@amodeo/proclaimer/feature/event";
import type { MidweekMeetingData } from "../../../schemas/midweek-meeting-data.ts";
import type { MidweekMeetingAssignment } from "../../../schemas/midweek-meeting-assignment.ts";

export type WeekScheduleData = {
  weekId: string;
  meetingData: MidweekMeetingData;
  assignments: Map<string, Publisher | undefined>;
  events: { type: string }[];
};

export function useMidweekMeetingScheduleData(
  dateRange: { firstMonday: string; lastMonday: string } | null,
): {
  weeks: WeekScheduleData[];
  isLoading: boolean;
} {
  const congregation = useStoredCongregation();
  const congregation_id = congregation?.id;

  const { data: meetingData } = useLiveQuery(
    (q) =>
      dateRange
        ? q
            .from({ m: midweekMeetingDataCollection })
            .where(({ m }) =>
              and(gte(m.week_id, dateRange.firstMonday), lte(m.week_id, dateRange.lastMonday)),
            )
        : undefined,
    [dateRange?.firstMonday, dateRange?.lastMonday],
  );

  const { data: assignments } = useLiveQuery(
    (q) =>
      dateRange
        ? q
            .from({ a: midweekMeetingAssignmentCollection })
            .where(({ a }) =>
              and(
                eq(a.congregation_id, congregation_id ?? ""),
                gte(a.week_id, dateRange.firstMonday),
                lte(a.week_id, dateRange.lastMonday),
              ),
            )
        : undefined,
    [congregation_id, dateRange?.firstMonday, dateRange?.lastMonday],
  );

  const { data: publishers } = useLiveQuery((q) => q.from({ p: publisherCollection }));

  const { data: events } = useLiveQuery((q) => q.from({ e: eventCollection }));

  const publisherMap = new Map<string, Publisher>();
  for (const publisher of publishers ?? []) {
    if (publisher.id) publisherMap.set(publisher.id, publisher);
  }

  const assignmentsByWeek = new Map<string, MidweekMeetingAssignment[]>();
  for (const assignment of assignments ?? []) {
    const existing = assignmentsByWeek.get(assignment.week_id) ?? [];
    existing.push(assignment);
    assignmentsByWeek.set(assignment.week_id, existing);
  }

  const weeks: WeekScheduleData[] = [];
  for (const meeting of meetingData ?? []) {
    const weekAssignments = assignmentsByWeek.get(meeting.week_id) ?? [];
    const assignmentMap = new Map<string, Publisher | undefined>();

    for (const assignment of weekAssignments) {
      const publisher = publisherMap.get(assignment.participant_id);
      assignmentMap.set(assignment.assignment_id, publisher);
    }

    const weekEvents = (events ?? [])
      .filter((e) => isEventInWeek(e, meeting.week_id))
      .map((e) => ({ type: e.type }));

    weeks.push({
      weekId: meeting.week_id,
      meetingData: meeting,
      assignments: assignmentMap,
      events: weekEvents,
    });
  }

  weeks.sort((a, b) => a.weekId.localeCompare(b.weekId));

  const isLoading = dateRange
    ? meetingData === undefined ||
      assignments === undefined ||
      publishers === undefined ||
      events === undefined
    : false;

  return { weeks, isLoading };
}

function getWeekEnd(weekId: string): string {
  const [year, month, day] = weekId.split("-").map(Number);
  return format(new Date(year, month - 1, day + 6), "yyyy-MM-dd");
}

// Compare ISO date strings directly to avoid timezone issues from Date parsing,
// and treat multi-day events as spanning start_date..end_date.
function isEventInWeek(event: EventRow, weekId: string): boolean {
  const eventStart = event.start_date.slice(0, 10);
  const eventEnd = (event.end_date ?? event.start_date).slice(0, 10);
  return eventStart <= getWeekEnd(weekId) && eventEnd >= weekId;
}
