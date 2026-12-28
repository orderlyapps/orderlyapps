import type { AvAssignmentID } from "../../schemas/av-assignment.ts";
import { AvMeetingSection } from "../av-meeting-section/AvMeetingSection.tsx";

export const WEEKEND_ATTENDANT_IDS: AvAssignmentID[] = ["entrance_weekend", "auditorium_weekend"];

export function WeekendAttendantsDisplay({ week_id }: { week_id: string }) {
  return (
    <AvMeetingSection
      week_id={week_id}
      title="Attendants"
      assignment_ids={WEEKEND_ATTENDANT_IDS}
      meeting_label="Weekend Meeting"
      edit_path_prefix="/schedules/weekend-meeting"
    />
  );
}
