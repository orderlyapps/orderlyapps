import type { MeetingProgram, MeetingProgramItem, MeetingSectionColor } from "./outlineProgram.ts";

/**
 * Document model for the chairman's weekly export. Built from the meeting
 * program only, so audio/video and attendant assignments never appear —
 * they are not part of `MeetingProgram.sections`.
 */
export interface ChairmanScheduleRow {
  title: string;
  /** Secondary line, e.g. ministry instructions or study material reference. */
  detail?: string;
  participant?: string;
  assistant?: string;
  assistantLabel?: string;
  /** Planned start time, e.g. "7:06". Undefined where no time is shown. */
  startTime?: string;
  /** Rendered bold red — used for the second-school dismissal reminder. */
  emphasis?: boolean;
  /** Songs and prayers get reduced bottom padding. */
  compact?: boolean;
}

export interface ChairmanScheduleSection {
  heading?: string;
  color: MeetingSectionColor;
  rows: ChairmanScheduleRow[];
}

export interface ChairmanScheduleDocument {
  title: string;
  weekLabel: string;
  sections: ChairmanScheduleSection[];
}

function rowTitle(item: MeetingProgramItem): string {
  const title = item.partNumber !== undefined ? `${item.partNumber}. ${item.title}` : item.title;
  return item.minutes !== undefined ? `${title} (${item.minutes} min)` : title;
}

// The meeting start time is hard-coded for every congregation for now.
const MEETING_START_HOUR = 19; // 7:00 PM
/** Treasures always begins 6 minutes after the start, Living as Christians 52. */
const TREASURES_START_OFFSET = 6;
const LIVING_START_OFFSET = 52;

/** Minutes allotted to the chairman's opening and closing comments. */
const INTRO_COMMENTS_MINUTES = 1;
const CONCLUDING_COMMENTS_MINUTES = 3;

/**
 * Durations for untimed items, used to advance the schedule clock. Ministry
 * and living parts carry their own minutes; songs, prayers, and the main
 * treasures items do not.
 */
const DEFAULT_MINUTES: Partial<Record<string, number>> = {
  song_first: 5,
  prayer_1: 0,
  chairman_1: 0,
  treasures: 10,
  gems: 10,
  school_1_bible_reading: 4,
  song_middle: 4,
  cbs_conductor: 30,
  circuit_visit_theme: 30,
  song_conclude: 4,
  prayer_2: 0,
};

function formatClock(totalMinutes: number): string {
  const minutes = totalMinutes % 60;
  const hour24 = Math.floor(totalMinutes / 60) % 24;
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour12}:${String(minutes).padStart(2, "0")}`;
}

/**
 * Items that show no start time: prayers and ministry parts. The bible
 * reading is the exception among school assignments — it does show a time.
 */
function hidesStartTime(itemId: string): boolean {
  return itemId.startsWith("prayer_") || /^school_\d+_apply_\d+$/.test(itemId);
}

function itemMinutes(item: MeetingProgramItem): number {
  return item.minutes ?? DEFAULT_MINUTES[item.id] ?? 5;
}

function auxiliarySchoolCounselors(program: MeetingProgram): {
  present: boolean;
  names: string[];
} {
  const names: string[] = [];
  let present = false;
  for (const section of program.sections) {
    if (!section.id.startsWith("school_")) {
      continue;
    }
    present = true;
    for (const block of section.blocks) {
      const counselor = block.items.find((item) => /^chairman_\d+$/.test(item.id));
      if (counselor?.assignee) {
        names.push(counselor.assignee);
      }
    }
  }
  return { present, names };
}

function toRow(item: MeetingProgramItem, startTime?: string): ChairmanScheduleRow {
  return {
    title: rowTitle(item),
    detail: item.subtitle,
    participant: item.assignee,
    assistant: item.assistant,
    assistantLabel: item.assistantLabel,
    startTime,
    compact: item.kind === "song" || item.id.startsWith("prayer_"),
  };
}

export interface NextWeekSchoolPublishersGroup {
  /** School number: 1 is the main hall, 2+ are auxiliary classrooms. */
  school: number;
  names: string[];
}

export interface BuildChairmanScheduleOptions {
  /** Publishers with school assignments (all schools) the following week. */
  nextWeekSchoolGroups?: NextWeekSchoolPublishersGroup[];
}

export function buildChairmanScheduleDocument(
  program: MeetingProgram,
  options: BuildChairmanScheduleOptions = {},
): ChairmanScheduleDocument {
  const startMinutes = MEETING_START_HOUR * 60;
  let clock = startMinutes;
  const secondSchool = auxiliarySchoolCounselors(program);

  const sections: ChairmanScheduleSection[] = [];
  for (const section of program.sections) {
    // Extra schools never appear in the export — the only trace is the
    // dismissal reminder after Spiritual Gems, which names the counselor.
    if (section.id.startsWith("school_")) {
      continue;
    }
    if (section.id === "treasures") {
      clock = startMinutes + TREASURES_START_OFFSET;
    }
    if (section.id === "living") {
      // The first Living as Christians assignment always starts 52 minutes in;
      // a leading middle song is placed immediately before it.
      const firstItem = section.blocks[0]?.items[0];
      clock =
        startMinutes +
        LIVING_START_OFFSET -
        (firstItem?.kind === "song" ? itemMinutes(firstItem) : 0);
    }

    const rows: ChairmanScheduleRow[] = [];
    for (const block of section.blocks) {
      for (const item of block.items) {
        const showTime = !hidesStartTime(item.id);
        // The chairman's own row is omitted; his name still appears on the
        // introductory comments row below.
        if (item.id !== "chairman_1") {
          rows.push(toRow(item, showTime ? formatClock(clock) : undefined));
        }
        clock += itemMinutes(item);
        // When auxiliary schools run, the chairman dismisses their students
        // after Spiritual Gems; name the counselors so he knows who takes over.
        if (item.id === "gems" && secondSchool.present) {
          rows.push({
            title: "Dismiss students to the second school",
            participant:
              secondSchool.names.length > 0
                ? `Counselor${secondSchool.names.length > 1 ? "s" : ""}: ${secondSchool.names.join(", ")}`
                : undefined,
            emphasis: true,
          });
        }
        // The chairman's 1-minute introductory comments follow his opening remarks.
        if (item.id === "chairman_1") {
          rows.push({
            title: `Introductory Comments (${INTRO_COMMENTS_MINUTES} min)`,
            participant: item.assignee,
            startTime: formatClock(clock),
          });
          clock += INTRO_COMMENTS_MINUTES;
        }
        // Concluding comments run for 3 minutes between the CBS and the final song.
        if (item.id === "cbs_conductor" || item.id === "circuit_visit_theme") {
          rows.push({
            title: `Concluding Comments (${CONCLUDING_COMMENTS_MINUTES} min)`,
            startTime: formatClock(clock),
          });
          clock += CONCLUDING_COMMENTS_MINUTES;
          const SCHOOL_LABELS: Record<number, string> = {
            1: "School assignments next week",
            2: "Second school next week",
            3: "Third school next week",
          };
          for (const group of options.nextWeekSchoolGroups ?? []) {
            if (group.names.length > 0) {
              rows.push({
                title: SCHOOL_LABELS[group.school] ?? `School ${group.school} next week`,
                detail: group.names.join(", "),
              });
            }
          }
        }
      }
    }
    if (rows.length > 0) {
      sections.push({ heading: section.title, color: section.color, rows });
    }
  }

  return {
    title: "Midweek Meeting",
    weekLabel: program.weekLabel,
    sections,
  };
}

export function chairmanScheduleFilename(
  document: ChairmanScheduleDocument,
  extension: "pdf" | "docx",
): string {
  return `${document.title} ${document.weekLabel}.${extension}`;
}
