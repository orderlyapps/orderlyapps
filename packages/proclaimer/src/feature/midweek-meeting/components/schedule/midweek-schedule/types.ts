import type { IonicColor } from "../../../../../ui/types/ionic-color.ts";

export type MidweekScheduleProps = {
  week_id: string;
  base_path: string;
};

export type MidweekAssignmentRow = {
  id: string;
  week_id: string;
  title: string;
  color: IonicColor;
  publisher?: string;
  assistant?: string;
  pin_to_first_column?: boolean;
  is_read_only?: boolean;
  base_path: string;
};

export type MeetingItemKind = "song" | "role" | "part" | "info";

export type MeetingProgramItem = {
  id: string;
  kind: MeetingItemKind;
  /** Leading part number extracted from the workbook title ("4. Starting a Conversation" → 4). */
  part_number?: number;
  title: string;
  /** Extra detail: bible reading reference, ministry instructions, CBS material. */
  subtitle?: string;
  /** Muted info line rendered without an icon, e.g. an outgoing speaker's talk theme. */
  note?: string;
  minutes?: number;
  assignee?: string;
  /** Publisher id behind `assignee`, used to highlight the current user's name. */
  assignee_publisher_id?: string;
  assistant?: string;
  /** Publisher id behind `assistant`. */
  assistant_publisher_id?: string;
  /** Label for the assistant line, e.g. "Assistant" or "Reader". */
  assistant_label?: string;
  /** Item comes from an event rather than editable assignments (e.g. CO visit talk). */
  is_read_only?: boolean;
};

export type MeetingProgramBlock = {
  /** School label when a week runs more than one school ("Main Hall", "Auxiliary Classroom 1"). */
  label?: string;
  items: MeetingProgramItem[];
};

export type MeetingProgramSection = {
  id: string;
  title?: string;
  color: IonicColor;
  blocks: MeetingProgramBlock[];
};

export type MeetingProgram = {
  sections: MeetingProgramSection[];
  /** Meeting workbook data exists for this week. */
  has_meeting_data: boolean;
};
