import { and, gte, lte, eq, useLiveQuery } from "@tanstack/react-db";
import { addWeeks, format, parseISO } from "date-fns";
import { cleanMajorCollection } from "../collections/clean-major.ts";
import { cleanMinorCollection } from "../collections/clean-minor.ts";
import type { CleanMajor } from "../schemas/clean-major.ts";
import type { CleanMinor } from "../schemas/clean-minor.ts";
import { groupCollection } from "@amodeo/proclaimer/feature/group";
import { useStoredCongregation } from "@amodeo/proclaimer/feature/congregation";
import { eventCollection, type EventRow } from "@amodeo/proclaimer/feature/event";
import { getWeekEventLabel } from "../utils/week-event-label.ts";
import { getTheocraticWeekLabel } from "@amodeo/proclaimer/util/date/getTheocraticWeekLabel";
import type { Group } from "@amodeo/proclaimer/feature/group";

export type CleaningWeekData = {
  weekId: string;
  weekLabel: string;
  eventLabel: string | null;
  majorGroupName: string | null;
  minorGroupName: string | null;
};

export function useCleaningScheduleData(
  dateRange: { firstMonday: string; lastMonday: string } | null,
): { weeks: CleaningWeekData[]; isLoading: boolean } {
  const congregation = useStoredCongregation();
  const congregation_id = congregation?.id;

  const { data: major_entries } = useLiveQuery(
    (q) =>
      dateRange && congregation_id
        ? q
            .from({ cm: cleanMajorCollection })
            .where(({ cm }) =>
              and(
                eq(cm.congregation_id, congregation_id),
                gte(cm.week_id, dateRange.firstMonday),
                lte(cm.week_id, dateRange.lastMonday),
              ),
            )
        : undefined,
    [congregation_id, dateRange?.firstMonday, dateRange?.lastMonday],
  );

  const { data: minor_entries } = useLiveQuery(
    (q) =>
      dateRange && congregation_id
        ? q
            .from({ cm: cleanMinorCollection })
            .where(({ cm }) =>
              and(
                eq(cm.congregation_id, congregation_id),
                gte(cm.week_id, dateRange.firstMonday),
                lte(cm.week_id, dateRange.lastMonday),
              ),
            )
        : undefined,
    [congregation_id, dateRange?.firstMonday, dateRange?.lastMonday],
  );

  const { data: groups } = useLiveQuery(
    (q) =>
      congregation_id
        ? q.from({ g: groupCollection }).where(({ g }) => eq(g.congregation_id, congregation_id))
        : undefined,
    [congregation_id],
  );

  const { data: events } = useLiveQuery(
    (q) =>
      congregation_id
        ? q.from({ e: eventCollection }).where(({ e }) => eq(e.congregation_id, congregation_id))
        : undefined,
    [congregation_id],
  );

  const isLoading = dateRange
    ? major_entries === undefined ||
      minor_entries === undefined ||
      groups === undefined ||
      events === undefined
    : false;

  const majorMap = new Map(
    ((major_entries as CleanMajor[] | undefined) ?? []).map((e) => [e.week_id, e.group_id]),
  );
  const minorMap = new Map(
    ((minor_entries as CleanMinor[] | undefined) ?? []).map((e) => [e.week_id, e.group_id]),
  );
  const groupMap = new Map<string, string>();
  for (const group of (groups as Group[] | undefined) ?? []) {
    if (group.id) groupMap.set(group.id, group.name);
  }

  const weeks: CleaningWeekData[] = [];
  if (dateRange) {
    const event_rows = (events as EventRow[] | undefined) ?? [];
    let current = parseISO(dateRange.firstMonday);
    const end = parseISO(dateRange.lastMonday);
    while (current <= end) {
      const weekId = format(current, "yyyy-MM-dd");
      const majorGroupId = majorMap.get(weekId);
      const minorGroupId = minorMap.get(weekId);
      weeks.push({
        weekId,
        weekLabel: getTheocraticWeekLabel(weekId, { format: "week-range-capital-case" }),
        eventLabel: getWeekEventLabel(event_rows, weekId),
        majorGroupName: majorGroupId ? (groupMap.get(majorGroupId) ?? null) : null,
        minorGroupName: minorGroupId ? (groupMap.get(minorGroupId) ?? null) : null,
      });
      current = addWeeks(current, 1);
    }
  }

  return { weeks, isLoading };
}
