import type { AvAssignmentID } from "../../schemas/av-assignment.ts";
import { AvMeetingSection } from "../av-meeting-section/AvMeetingSection.tsx";

const ATTENDANT_IDS: AvAssignmentID[] = ["entrance_midweek", "auditorium_midweek"];

export function MidweekAttendantsDisplay({ week_id }: { week_id: string }) {
  return (
    <AvMeetingSection
      week_id={week_id}
      title="Attendants"
      assignment_ids={ATTENDANT_IDS}
      meeting_label="Midweek Meeting"
      edit_path_prefix="/schedules/midweek-meeting"
    />
  );
}
