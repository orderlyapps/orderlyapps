import { getTheocraticWeekLabel } from "@amodeo/proclaimer/util/date/getTheocraticWeekLabel";
import { getPublisherDisplayName, type Publisher } from "@amodeo/proclaimer/feature/publisher";
import type { MidweekMeetingAssignment } from "../schemas/midweek-meeting-assignment.ts";
import type {
  MeetingProgram,
  MeetingProgramItem,
} from "../components/schedule/midweek-schedule/types.ts";

export interface AssignmentMessage {
  publisher_id: string;
  name: string;
  phone?: string;
  body: string;
}

export function isUserMidweekChairman(
  assignments: MidweekMeetingAssignment[],
  week_id: string,
  publisher_id: string | null | undefined,
): boolean {
  if (!publisher_id) {
    return false;
  }
  return assignments.some(
    (assignment) =>
      assignment.week_id === week_id &&
      assignment.assignment_id === "chairman_1" &&
      assignment.participant_id === publisher_id,
  );
}

/** Returns the "other half" assignment id for paired assignments
 *  (student/assistant, CBS conductor/reader). */
function partnerAssignment(
  assignment_id: string,
): { assignment_id: string; preposition: "with" | "for" } | null {
  const apply_match = assignment_id.match(/^(school_\d)_apply_(\d)$/);
  if (apply_match) {
    return {
      assignment_id: `${apply_match[1]}_assistant_${apply_match[2]}`,
      preposition: "with",
    };
  }
  const assistant_match = assignment_id.match(/^(school_\d)_assistant_(\d)$/);
  if (assistant_match) {
    return {
      assignment_id: `${assistant_match[1]}_apply_${assistant_match[2]}`,
      preposition: "for",
    };
  }
  if (assignment_id === "cbs_conductor") {
    return { assignment_id: "cbs_reader", preposition: "with" };
  }
  if (assignment_id === "cbs_reader") {
    return { assignment_id: "cbs_conductor", preposition: "for" };
  }
  return null;
}

interface ProgramItemEntry {
  item: MeetingProgramItem;
  context?: string;
}

function programItemEntries(program: MeetingProgram): ProgramItemEntry[] {
  return program.sections.flatMap((section) =>
    section.blocks.flatMap((block) => {
      const context = block.label ?? (section.id.startsWith("school_") ? section.title : undefined);
      return block.items.map((item) => ({ item, context }));
    }),
  );
}

function assignmentLabel(item: MeetingProgramItem, context: string | undefined): string {
  const numbered =
    item.part_number !== undefined ? `${item.part_number}. ${item.title}` : item.title;
  const meta = [item.minutes !== undefined ? `${item.minutes} min` : undefined].filter(
    (value): value is string => Boolean(value),
  );
  const titled = meta.length > 0 ? `${numbered} (${meta.join(", ")})` : numbered;
  const detailed = item.subtitle ? `${titled} — ${item.subtitle}` : titled;
  return context ? `${context}: ${detailed}` : detailed;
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
  return publisher ? getPublisherDisplayName(publisher).split(/\s+/)[0] : "there";
}

function assignmentMessageDetails(item: MeetingProgramItem, context?: string): string {
  const details = [assignmentLabel(item, context)];
  if (item.assistant) {
    details.push(`${item.assistant_label ?? "Assistant"}: ${item.assistant}`);
  }
  return details.join("\n");
}

export function buildAssignmentConfirmationBody({
  name,
  assignment,
  details,
}: {
  name: string;
  assignment: string;
  details: string;
}): string {
  return `Hi ${name},\nThis is just to confirm you are ok for your upcoming ${assignment} assignment. Here are the details:\n\n${details}`;
}

const MESSAGE_EXCLUDED_ASSIGNMENT = /^chairman_1$/;

/** Per-assignment confirmation messages for the week's chairman, keyed by
 *  program item id (which matches the assignment id for messagable rows). */
export function buildChairmanAssignmentMessages({
  program,
  week_id,
  assignments = [],
  publishers = [],
  phone_lookup,
  current_publisher_id,
}: {
  program: MeetingProgram;
  week_id: string;
  assignments?: MidweekMeetingAssignment[];
  publishers?: Publisher[];
  phone_lookup: (publisher_id: string) => string | null;
  current_publisher_id?: string | null;
}): Map<string, AssignmentMessage> {
  const messages = new Map<string, AssignmentMessage>();
  if (!isUserMidweekChairman(assignments, week_id, current_publisher_id)) {
    return messages;
  }

  const publisher_by_id = new Map(
    publishers.flatMap((publisher) => (publisher.id ? [[publisher.id, publisher] as const] : [])),
  );
  const assignment_by_id = new Map<string, MidweekMeetingAssignment>(
    assignments
      .filter((assignment) => assignment.week_id === week_id)
      .map((assignment) => [assignment.assignment_id, assignment]),
  );

  for (const { item, context } of programItemEntries(program)) {
    if (item.kind === "song" || item.kind === "info" || item.is_read_only) {
      continue;
    }
    if (
      MESSAGE_EXCLUDED_ASSIGNMENT.test(item.id) ||
      partnerAssignment(item.id)?.preposition === "for"
    ) {
      continue;
    }
    const participant_id =
      assignment_by_id.get(item.id)?.participant_id ?? item.assignee_publisher_id;
    if (!participant_id || participant_id === current_publisher_id) {
      continue;
    }
    const publisher = publisher_by_id.get(participant_id);
    messages.set(item.id, {
      publisher_id: participant_id,
      name: publisher ? getPublisherDisplayName(publisher) : "Unknown participant",
      phone: phone_lookup(participant_id) ?? undefined,
      body: buildAssignmentConfirmationBody({
        name: greetingName(publisher),
        assignment: "CLAM Meeting",
        details: `${getTheocraticWeekLabel(week_id, { format: "week-range-capital-case" })}\n${assignmentMessageDetails(item, context)}`,
      }),
    });
  }
  return messages;
}

export function sanitizeMessagePhoneNumber(phone: string): string {
  return phone.replace(/[^\d+]/g, "");
}

export function smsUriWithBody(
  phone: string | undefined,
  body: string,
  userAgent = typeof navigator === "undefined" ? "" : navigator.userAgent,
): string {
  const sanitized = phone ? sanitizeMessagePhoneNumber(phone) : "";
  const separator = /iPad|iPhone|iPod/.test(userAgent) ? "&" : "?";
  return `sms:${sanitized}${separator}body=${encodeURIComponent(body)}`;
}
