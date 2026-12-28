import type { AvAssignmentID } from "../../schemas/av-assignment.ts";
import { AvMeetingSection } from "../av-meeting-section/AvMeetingSection.tsx";

export const WEEKEND_AUDIO_VIDEO_IDS: AvAssignmentID[] = [
  "audio_weekend",
  "video_weekend",
  "platform_weekend",
  "zoom_weekend",
  "microphone_1_weekend",
  "microphone_2_weekend",
];

export function WeekendAssignmentsDisplay({ week_id }: { week_id: string }) {
  return (
    <AvMeetingSection
      week_id={week_id}
      title="Audio & Video"
      assignment_ids={WEEKEND_AUDIO_VIDEO_IDS}
      meeting_label="Weekend Meeting"
      edit_path_prefix="/schedules/weekend-meeting"
    />
  );
}
