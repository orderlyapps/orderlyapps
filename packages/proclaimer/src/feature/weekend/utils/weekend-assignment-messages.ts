import { getTheocraticWeekLabel } from "@amodeo/proclaimer/util/date/getTheocraticWeekLabel";
import type { Publisher } from "@amodeo/proclaimer/feature/publisher";
import type { MeetingProgramItem } from "../../midweek-meeting/components/schedule/midweek-schedule/types.ts";
import {
  buildAssignmentConfirmationBody,
  type AssignmentMessage,
} from "../../midweek-meeting/utils/assignment-messages.ts";
import {
  outgoingAssignmentIdPrefix,
  publicTalkAssignmentId,
  type WeekendMeetingProgram,
} from "./build-weekend-program.ts";

// TODO: venue details are hardcoded for one congregation; make configurable per congregation.
const WEEKEND_MEETING_TIME = "Saturday 3pm";
const WEEKEND_MEETING_ADDRESS = "104 Collinson St, Tenambit";

function publisherName(publisher: Publisher | undefined): string | undefined {
  if (!publisher) {
    return undefined;
  }
  const first = publisher.display_name?.trim() || publisher.first_name;
  return `${first} ${publisher.last_name}`.trim();
}

function greetingName(publisher: Publisher | undefined): string {
  const display = publisher?.display_name?.trim();
  if (display) {
    return display;
  }
  const first = publisher?.first_name.trim();
  if (first) {
    return first;
  }
  return publisherName(publisher)?.split(/\s+/)[0] ?? "there";
}

function isPublicTalkItem(item: MeetingProgramItem): boolean {
  return item.id === publicTalkAssignmentId || item.id.startsWith(outgoingAssignmentIdPrefix);
}

function talkOutlineLine(parts: (string | number | undefined)[]): string | undefined {
  const line = parts
    .map((part) => (part === undefined ? "" : String(part).trim()))
    .filter((part) => part.length > 0)
    .join(" ");
  return line.length > 0 ? line : undefined;
}

function publicTalkDetails(item: MeetingProgramItem, week_label: string): string {
  if (item.id.startsWith(outgoingAssignmentIdPrefix)) {
    return [week_label, item.subtitle, talkOutlineLine([item.part_number, item.note])]
      .filter((line): line is string => Boolean(line))
      .join("\n");
  }
  const theme =
    item.part_number === undefined && item.title === "Public Talk" ? undefined : item.title;
  return [
    week_label,
    WEEKEND_MEETING_TIME,
    WEEKEND_MEETING_ADDRESS,
    talkOutlineLine([item.part_number, theme]),
  ]
    .filter((line): line is string => Boolean(line))
    .join("\n");
}

function weekendItemDetails(
  item: MeetingProgramItem,
  week_label: string,
): {
  assignment: string;
  details: string;
} {
  if (isPublicTalkItem(item)) {
    return { assignment: "Public Talk", details: publicTalkDetails(item, week_label) };
  }
  const numbered =
    item.part_number !== undefined ? `${item.part_number}. ${item.title}` : item.title;
  const extras = [item.subtitle, item.note].filter((value): value is string => Boolean(value));
  return {
    assignment: "Weekend Meeting",
    details: [
      week_label,
      extras.length > 0 ? `${numbered} — ${extras.join(" — ")}` : numbered,
    ].join("\n"),
  };
}

/** Per-assignment confirmation messages for the weekend meeting's public talk,
 *  chairman, reader and outgoing speakers, keyed by program item id. */
export function buildWeekendAssignmentMessages({
  program,
  week_id,
  publishers = [],
  phone_lookup,
  current_publisher_id,
}: {
  program: WeekendMeetingProgram;
  week_id: string;
  publishers?: Publisher[];
  phone_lookup: (publisher_id: string) => string | null;
  current_publisher_id?: string | null;
}): Map<string, AssignmentMessage> {
  const messages = new Map<string, AssignmentMessage>();

  const publisherById = new Map(
    publishers.flatMap((publisher) => (publisher.id ? [[publisher.id, publisher] as const] : [])),
  );
  const weekLabel = getTheocraticWeekLabel(week_id, { format: "week-range-capital-case" });

  for (const section of program.sections) {
    for (const block of section.blocks) {
      for (const item of block.items) {
        if (item.is_read_only || !item.assignee_publisher_id) {
          continue;
        }
        const publisher_id = item.assignee_publisher_id;
        if (publisher_id === current_publisher_id) {
          continue;
        }
        const publisher = publisherById.get(publisher_id);
        const { assignment, details } = weekendItemDetails(item, weekLabel);
        messages.set(item.id, {
          publisher_id,
          name: publisherName(publisher) ?? "Unknown participant",
          phone: phone_lookup(publisher_id) ?? undefined,
          body: buildAssignmentConfirmationBody({
            name: greetingName(publisher),
            assignment,
            details,
          }),
        });
      }
    }
  }
  return messages;
}
