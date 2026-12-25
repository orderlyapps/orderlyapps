import type { Congregation } from "@amodeo/proclaimer/feature/congregation";
import type { Publisher } from "@amodeo/proclaimer/feature/publisher";
import type { Outline, SpeakerAssignment } from "@amodeo/proclaimer/feature/speaker";
import type {
  MeetingProgramItem,
  MeetingProgramSection,
} from "../../midweek-meeting/components/schedule/midweek-schedule/types.ts";
import type { WeekendAssignment } from "../schemas/weekend-assignment.ts";

export const publicTalkAssignmentId = "public_talk";

// Outgoing speaker assignments are speaker_assignment rows hosted by another
// congregation. The program item id is `outgoing_<host congregation id>`;
// `outgoing_new` is the create route.
export const outgoingAssignmentIdPrefix = "outgoing_";
export const newOutgoingAssignmentId = `${outgoingAssignmentIdPrefix}new`;

export function outgoingAssignmentItemId(congregation_id: string): string {
  return `${outgoingAssignmentIdPrefix}${congregation_id}`;
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Parse an `outgoing_*` assignment id. Returns `{ host_congregation_id }` for an
 * existing assignment, `{}` for the create route, or null when the id is not
 * an outgoing assignment id.
 */
export function parseOutgoingAssignmentId(
  assignment_id: string,
): { host_congregation_id?: string } | null {
  if (!assignment_id.startsWith(outgoingAssignmentIdPrefix)) {
    return null;
  }
  const rest = assignment_id.slice(outgoingAssignmentIdPrefix.length);
  if (rest === "new") {
    return {};
  }
  return UUID_PATTERN.test(rest) ? { host_congregation_id: rest } : null;
}

export interface WeekendMeetingProgram {
  sections: MeetingProgramSection[];
  /** Any speaker or assignment data exists for this week. */
  has_meeting_data: boolean;
}

export interface BuildWeekendProgramInput {
  week_id: string;
  congregation_id?: string | null;
  speaker_assignments?: SpeakerAssignment[];
  weekend_assignments?: WeekendAssignment[];
  outlines?: Outline[];
  publishers?: Publisher[];
  congregations?: Congregation[];
  /** Circuit visit weekend talk theme; replaces the scheduled public talk. */
  weekend_theme?: string;
  /** Resolved circuit overseer display name for the weekend talk. */
  overseer_name?: string;
  /** Render the chairman/reader rows even when the week has no meeting
   *  data, so users with edit permission can assign the roles. */
  include_weekend_meeting?: boolean;
  /** Render the public talk row for users who may edit speaker assignments. */
  include_public_talk_assignment?: boolean;
}

function publisherName(publisher: Publisher | undefined): string | undefined {
  if (!publisher) {
    return undefined;
  }
  const first = publisher.display_name?.trim() || publisher.first_name;
  return `${first} ${publisher.last_name}`.trim();
}

function outlineNumber(outline: Outline | undefined): number | undefined {
  if (!outline) {
    return undefined;
  }
  const parsed = Number.parseInt(outline.id, 10);
  return Number.isNaN(parsed) ? undefined : parsed;
}

export function buildWeekendProgram(input: BuildWeekendProgramInput): WeekendMeetingProgram {
  const {
    week_id,
    congregation_id,
    speaker_assignments = [],
    weekend_assignments = [],
    outlines = [],
    publishers = [],
    congregations = [],
    weekend_theme,
    overseer_name,
    include_weekend_meeting = false,
    include_public_talk_assignment = false,
  } = input;

  const publisherById = new Map<string, Publisher>();
  for (const publisher of publishers) {
    if (publisher.id) {
      publisherById.set(publisher.id, publisher);
    }
  }
  const congregationById = new Map<string, Congregation>();
  for (const congregation of congregations) {
    if (congregation.id) {
      congregationById.set(congregation.id, congregation);
    }
  }
  const outlineById = new Map<string, Outline>();
  for (const outline of outlines) {
    outlineById.set(outline.id, outline);
  }

  const resolveParticipant = (participant_id: string | undefined): string | undefined =>
    participant_id ? publisherName(publisherById.get(participant_id)) : undefined;

  // The speaker giving the public talk at our own hall this week.
  const homeTalk = speaker_assignments.find(
    (row) => row.week_id === week_id && row.congregation_id === congregation_id,
  );
  const speaker = homeTalk ? publisherById.get(homeTalk.speaker_id) : undefined;
  const speakerCongregation =
    speaker?.congregation_id && speaker.congregation_id !== congregation_id
      ? congregationById.get(speaker.congregation_id)
      : undefined;
  const talkOutline = homeTalk?.outline_id ? outlineById.get(homeTalk.outline_id) : undefined;

  const weekAssignments = weekend_assignments.filter((row) => row.week_id === week_id);
  const participantFor = (assignment_id: WeekendAssignment["assignment_id"]) =>
    weekAssignments.find((row) => row.assignment_id === assignment_id)?.participant_id;
  const assigneeFor = (assignment_id: WeekendAssignment["assignment_id"]) =>
    resolveParticipant(participantFor(assignment_id));
  const assigneePublisherFor = (assignment_id: WeekendAssignment["assignment_id"]) =>
    participantFor(assignment_id);

  // Our publishers giving the talk at other congregations this week. Only
  // meaningful with a known home congregation; without one every row would
  // look "outgoing" for publishers missing a congregation id.
  const outgoing = congregation_id
    ? speaker_assignments.filter(
        (row) =>
          row.week_id === week_id &&
          row.congregation_id !== congregation_id &&
          publisherById.get(row.speaker_id)?.congregation_id === congregation_id,
      )
    : [];

  const hasMeetingData = Boolean(homeTalk || weekAssignments.length > 0 || outgoing.length > 0);

  const talkItem: MeetingProgramItem = weekend_theme
    ? {
        id: publicTalkAssignmentId,
        kind: "part",
        title: weekend_theme,
        assignee: overseer_name,
        is_read_only: true,
      }
    : {
        id: publicTalkAssignmentId,
        kind: "part",
        part_number: outlineNumber(talkOutline),
        title: talkOutline?.theme || "Public Talk",
        assignee: homeTalk
          ? `${publisherName(speaker) ?? "Unknown Speaker"}${
              speakerCongregation ? ` (${speakerCongregation.name})` : ""
            }`
          : undefined,
        assignee_publisher_id: homeTalk?.speaker_id,
      };

  const outgoingItems: MeetingProgramItem[] = outgoing.map((row) => {
    const outline = row.outline_id ? outlineById.get(row.outline_id) : undefined;
    return {
      id: outgoingAssignmentItemId(row.congregation_id),
      kind: "info",
      part_number: outlineNumber(outline),
      title: publisherName(publisherById.get(row.speaker_id)) ?? "Unknown Speaker",
      subtitle: congregationById.get(row.congregation_id)?.name || undefined,
      note: outline?.theme,
      assignee_publisher_id: row.speaker_id,
    };
  });

  const showWeekendRoles = hasMeetingData || Boolean(weekend_theme) || include_weekend_meeting;
  const meetingItems: MeetingProgramItem[] = [
    talkItem,
    ...(showWeekendRoles
      ? [
          {
            id: "chairman",
            kind: "role" as const,
            title: "Chairman",
            assignee: assigneeFor("chairman"),
            assignee_publisher_id: assigneePublisherFor("chairman"),
          },
          {
            id: "reader",
            kind: "role" as const,
            title: "Watchtower Reader",
            assignee: assigneeFor("reader"),
            assignee_publisher_id: assigneePublisherFor("reader"),
          },
        ]
      : []),
  ];

  const sections: MeetingProgramSection[] = [];
  if (
    hasMeetingData ||
    weekend_theme ||
    include_weekend_meeting ||
    include_public_talk_assignment
  ) {
    sections.push({
      id: "meeting",
      color: "medium",
      blocks: [{ items: meetingItems }],
    });
  }
  if (outgoingItems.length > 0) {
    sections.push({
      id: "outgoing",
      title: "Outgoing Speakers",
      color: "medium",
      blocks: [{ items: outgoingItems }],
    });
  }

  return {
    sections,
    has_meeting_data: hasMeetingData || Boolean(weekend_theme),
  };
}
