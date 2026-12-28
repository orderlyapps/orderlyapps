import type { AvAssignmentID } from "../../schemas/av-assignment.ts";
import { AvMeetingSection } from "../av-meeting-section/AvMeetingSection.tsx";

export const MIDWEEK_AUDIO_VIDEO_IDS: AvAssignmentID[] = [
  "audio_midweek",
  "video_midweek",
  "platform_midweek",
  "zoom_midweek",
  "microphone_1_midweek",
  "microphone_2_midweek",
];

export function MidweekAssignmentsDisplay({ week_id }: { week_id: string }) {
  return (
    <AvMeetingSection
      week_id={week_id}
      title="Audio & Video"
      assignment_ids={MIDWEEK_AUDIO_VIDEO_IDS}
      meeting_label="Midweek Meeting"
      edit_path_prefix="/schedules/midweek-meeting"
    />
  );
}
