import { addDays, parseISO } from "date-fns";
import type { Publisher } from "@amodeo/proclaimer/feature/publisher";
import { getPublisherDisplayName } from "../../../../publisher/utils/publisher-name.ts";
import type {
  MeetingProgram as ScheduleProgram,
  MeetingProgramItem as ScheduleItem,
} from "../../schedule/midweek-schedule/types.ts";
import type { MidweekMeetingAssignment } from "../../../schemas/midweek-meeting-assignment.ts";
import type { NextWeekSchoolPublishersGroup } from "./chairmanSchedule.ts";

export type MeetingSectionColor = "medium" | "jw_slate" | "jw_brown" | "jw_red";
export type MeetingProgramItem = Omit<ScheduleItem, "part_number" | "assistant_label"> & {
  partNumber?: number;
  assistantLabel?: string;
};
export interface MeetingProgram {
  weekLabel: string;
  sections: {
    id: string;
    title?: string;
    color: MeetingSectionColor;
    blocks: { label?: string; items: MeetingProgramItem[] }[];
  }[];
}

function publisherName(publisher: Publisher): string {
  return `${publisher.display_name?.trim() || publisher.first_name} ${publisher.last_name}`.trim();
}

export function outlineWeekLabel(week_id: string): string {
  const start = parseISO(week_id);
  const end = addDays(start, 6);
  const monthName = (date: Date) => date.toLocaleDateString(undefined, { month: "long" });
  return `${monthName(start)} ${start.getDate()} – ${start.getMonth() === end.getMonth() ? "" : `${monthName(end)} `}${end.getDate()}`;
}

export function toOutlineProgram(
  week_id: string,
  program: ScheduleProgram,
  publishers: Publisher[],
): MeetingProgram {
  const nameFor = (publisher_id: string | undefined, fallback: string | undefined) => {
    const publisher = publisher_id
      ? publishers.find((candidate) => candidate.id === publisher_id)
      : publishers.find((candidate) => getPublisherDisplayName(candidate) === fallback);
    return publisher ? publisherName(publisher) : fallback;
  };
  return {
    weekLabel: outlineWeekLabel(week_id),
    sections: program.sections.map((section) => ({
      ...section,
      color: section.color as MeetingSectionColor,
      blocks: section.blocks.map((block) => ({
        ...block,
        items: block.items.map((item) => ({
          ...item,
          partNumber: item.part_number,
          assistantLabel: item.assistant_label,
          assignee: nameFor(item.assignee_publisher_id, item.assignee),
          assistant: nameFor(item.assistant_publisher_id, item.assistant),
        })),
      })),
    })),
  };
}

export function nextWeekSchoolGroups(
  assignments: MidweekMeetingAssignment[],
  publishers: Publisher[],
): NextWeekSchoolPublishersGroup[] {
  const by_school = new Map<number, { seen: Set<string>; names: string[] }>();
  for (const assignment of assignments) {
    const match = /^school_(\d+)_(?!assistant_)/.exec(assignment.assignment_id);
    if (!match || !assignment.participant_id) continue;
    const school = Number(match[1]);
    const group = by_school.get(school) ?? { seen: new Set<string>(), names: [] };
    if (!group.seen.has(assignment.participant_id)) {
      const publisher = publishers.find((candidate) => candidate.id === assignment.participant_id);
      if (publisher) {
        group.seen.add(assignment.participant_id);
        group.names.push(publisherName(publisher));
      }
    }
    by_school.set(school, group);
  }
  return [...by_school.entries()]
    .sort(([a], [b]) => a - b)
    .map(([school, group]) => ({ school, names: group.names }));
}
