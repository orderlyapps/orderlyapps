import type { Publisher } from "@amodeo/proclaimer/feature/publisher";
import { getPublisherDisplayName } from "@amodeo/proclaimer/feature/publisher";
import type { MidweekMeetingData } from "../schemas/midweek-meeting-data.ts";
import type { MidweekMeetingAssignment } from "../schemas/midweek-meeting-assignment.ts";
import type { CircuitVisitInfo } from "./get-meeting-parts.ts";
import type {
  MeetingProgram,
  MeetingProgramBlock,
  MeetingProgramItem,
  MeetingProgramSection,
} from "../components/schedule/midweek-schedule/types.ts";

const NUMBERED_TITLE_PATTERN = /^(\d+)\.\s*(.+)$/;

function splitNumberedTitle(title: string): { part_number?: number; title: string } {
  const match = NUMBERED_TITLE_PATTERN.exec(title.trim());
  if (!match) {
    return { title: title.trim() };
  }
  return { part_number: Number(match[1]), title: match[2].trim() };
}

function songLabel(song: string | number | null | undefined): string | undefined {
  if (song === null || song === undefined || song === "") {
    return undefined;
  }
  const text = String(song).trim();
  return /^\d+$/.test(text) ? `Song ${text}` : text;
}

function publisherName(publisher: Publisher | undefined): string | undefined {
  return publisher ? getPublisherDisplayName(publisher) : undefined;
}

const SCHOOL_COUNT = 3;

function schoolHasChairman(assignments: MidweekMeetingAssignment[], school: number): boolean {
  return assignments.some((a) => a.assignment_id === `chairman_${school}`);
}

export function buildMeetingProgram(input: {
  meeting?: MidweekMeetingData | null;
  assignments?: MidweekMeetingAssignment[];
  publishers?: Publisher[];
  circuit_visit?: CircuitVisitInfo;
}): MeetingProgram {
  const { meeting, assignments = [], publishers = [], circuit_visit } = input;

  const publisherById = new Map<string, Publisher>();
  for (const publisher of publishers) {
    if (publisher.id) {
      publisherById.set(publisher.id, publisher);
    }
  }

  const participantFor = (assignmentId: string): { name?: string; publisher_id?: string } => {
    const participantId = assignments.find((a) => a.assignment_id === assignmentId)?.participant_id;
    return {
      name: participantId ? publisherName(publisherById.get(participantId)) : undefined,
      publisher_id: participantId ?? undefined,
    };
  };

  const assigneeFields = (assignmentId: string) => {
    const { name, publisher_id } = participantFor(assignmentId);
    return { assignee: name, assignee_publisher_id: publisher_id };
  };

  const assistantFields = (assignmentId: string) => {
    const { name, publisher_id } = participantFor(assignmentId);
    return { assistant: name, assistant_publisher_id: publisher_id };
  };

  const circuitVisitTheme = circuit_visit?.theme;

  const program: MeetingProgram = {
    sections: [],
    has_meeting_data: Boolean(meeting),
  };

  if (!meeting) {
    return program;
  }

  // Which schools actually run this week (school 1 always exists conceptually,
  // extra schools appear only when they have a counselor/chairman assigned).
  const extraSchools: number[] = [];
  for (let school = 2; school <= SCHOOL_COUNT; school++) {
    if (schoolHasChairman(assignments, school)) {
      extraSchools.push(school);
    }
  }

  const openingItems: MeetingProgramItem[] = [
    {
      id: "song_first",
      kind: "song",
      title: songLabel(meeting.mwb_song_first) ?? "Song",
    },
    {
      id: "prayer_1",
      kind: "role",
      title: "Opening Prayer",
      ...assigneeFields("prayer_1"),
    },
    { id: "chairman_1", kind: "role", title: "Chairman", ...assigneeFields("chairman_1") },
  ];

  const treasuresItems: MeetingProgramItem[] = [];
  const talkTitle = meeting.mwb_tgw_talk_title || meeting.mwb_tgw_talk;
  if (talkTitle) {
    const { part_number, title } = splitNumberedTitle(talkTitle);
    treasuresItems.push({
      id: "treasures",
      kind: "part",
      part_number,
      title: title || meeting.mwb_tgw_talk,
      ...assigneeFields("treasures"),
    });
  }
  if (meeting.mwb_tgw_gems_title) {
    const { part_number, title } = splitNumberedTitle(meeting.mwb_tgw_gems_title);
    treasuresItems.push({
      id: "gems",
      kind: "part",
      part_number,
      title,
      ...assigneeFields("gems"),
    });
  }
  const breadTitle = meeting.mwb_tgw_bread_title || (meeting.mwb_tgw_bread ? "Bible Reading" : "");
  let bibleReadingPart: { part_number?: number; title: string } | undefined;
  if (breadTitle) {
    bibleReadingPart = splitNumberedTitle(breadTitle);
    treasuresItems.push({
      id: "school_1_bible_reading",
      kind: "part",
      part_number: bibleReadingPart.part_number,
      title: bibleReadingPart.title,
      subtitle: meeting.mwb_tgw_bread || undefined,
      ...assigneeFields("school_1_bible_reading"),
    });
  }

  // Ministry parts are shared by every school; each school gets its own assignees.
  const ministryParts: {
    index: number;
    part_number?: number;
    title: string;
    subtitle?: string;
    minutes?: number;
  }[] = [];
  for (let index = 1; index <= 4; index++) {
    const rawTitle =
      meeting[`mwb_ayf_part${index}_title` as keyof MidweekMeetingData] ||
      meeting[`mwb_ayf_part${index}_type` as keyof MidweekMeetingData];
    if (typeof rawTitle !== "string" || !rawTitle) {
      continue;
    }
    const detail = meeting[`mwb_ayf_part${index}` as keyof MidweekMeetingData];
    const minutes = meeting[`mwb_ayf_part${index}_time` as keyof MidweekMeetingData];
    const { part_number, title } = splitNumberedTitle(rawTitle);
    ministryParts.push({
      index,
      part_number,
      title,
      subtitle: typeof detail === "string" && detail ? detail : undefined,
      minutes: typeof minutes === "number" ? minutes : undefined,
    });
  }

  const schoolMinistryItems = (school: number): MeetingProgramItem[] =>
    ministryParts.map((part) => ({
      id: `school_${school}_apply_${part.index}`,
      kind: "part" as const,
      part_number: part.part_number,
      title: part.title,
      subtitle: part.subtitle,
      minutes: part.minutes,
      ...assigneeFields(`school_${school}_apply_${part.index}`),
      ...assistantFields(`school_${school}_assistant_${part.index}`),
      assistant_label: "Assistant",
    }));

  const ministryBlocks: MeetingProgramBlock[] = [{ items: schoolMinistryItems(1) }];
  const extraSchoolSections: MeetingProgramSection[] = extraSchools.map((school) => ({
    id: `school_${school}`,
    title: school === 2 ? "Second School" : `Auxiliary Classroom ${school - 1}`,
    color: "jw_brown",
    blocks: [
      {
        items: [
          {
            id: `chairman_${school}`,
            kind: "role",
            title: "Counselor",
            ...assigneeFields(`chairman_${school}`),
          },
          ...(bibleReadingPart
            ? [
                {
                  id: `school_${school}_bible_reading`,
                  kind: "part" as const,
                  part_number: bibleReadingPart.part_number,
                  title: bibleReadingPart.title,
                  subtitle: meeting.mwb_tgw_bread || undefined,
                  ...assigneeFields(`school_${school}_bible_reading`),
                },
              ]
            : []),
          ...schoolMinistryItems(school),
        ],
      },
    ],
  }));

  const livingItems: MeetingProgramItem[] = [];
  const middleSong = songLabel(meeting.mwb_song_middle);
  if (middleSong) {
    livingItems.push({ id: "song_middle", kind: "song", title: middleSong });
  }
  for (let index = 1; index <= 2; index++) {
    const rawTitle =
      meeting[`mwb_lc_part${index}_title` as keyof MidweekMeetingData] ||
      meeting[`mwb_lc_part${index}` as keyof MidweekMeetingData];
    if (typeof rawTitle !== "string" || !rawTitle) {
      continue;
    }
    const content = meeting[`mwb_lc_part${index}_content` as keyof MidweekMeetingData];
    const minutes = meeting[`mwb_lc_part${index}_time` as keyof MidweekMeetingData];
    const { part_number, title } = splitNumberedTitle(rawTitle);
    livingItems.push({
      id: `living_${index}`,
      kind: "part",
      part_number,
      title,
      subtitle: typeof content === "string" && content ? content : undefined,
      minutes: typeof minutes === "number" ? minutes : undefined,
      ...assigneeFields(`living_${index}`),
    });
  }
  // A visiting circuit overseer delivers the final talk in place of the CBS
  // and closes the meeting himself, so the regular CBS row and closing
  // prayer are omitted that week.
  if (circuitVisitTheme) {
    livingItems.push({
      id: "circuit_visit_theme",
      kind: "part",
      title: circuitVisitTheme,
      assignee: circuit_visit?.overseer_name,
      is_read_only: true,
    });
  } else if (meeting.mwb_lc_cbs_title || meeting.mwb_lc_cbs) {
    const { part_number, title } = splitNumberedTitle(
      meeting.mwb_lc_cbs_title || "Congregation Bible Study",
    );
    livingItems.push({
      id: "cbs_conductor",
      kind: "part",
      part_number,
      title,
      subtitle: meeting.mwb_lc_cbs || undefined,
      ...assigneeFields("cbs_conductor"),
      ...assistantFields("cbs_reader"),
      assistant_label: "Reader",
    });
  }
  const concludingSong = songLabel(meeting.mwb_song_conclude);
  if (concludingSong) {
    livingItems.push({ id: "song_conclude", kind: "song", title: concludingSong });
  }
  if (!circuitVisitTheme) {
    livingItems.push({
      id: "prayer_2",
      kind: "role",
      title: "Closing Prayer",
      ...assigneeFields("prayer_2"),
    });
  }

  program.sections = [
    { id: "opening", color: "medium", blocks: [{ items: openingItems }] },
    {
      id: "treasures",
      title: "Treasures From God's Word",
      color: "jw_slate",
      blocks: [{ items: treasuresItems }],
    },
    {
      id: "ministry",
      title: "Apply Yourself to the Field Ministry",
      color: "jw_brown",
      blocks: ministryBlocks,
    },
    ...extraSchoolSections,
    {
      id: "living",
      title: "Living as Christians",
      color: "jw_red",
      blocks: [{ items: livingItems }],
    },
  ];

  return program;
}
