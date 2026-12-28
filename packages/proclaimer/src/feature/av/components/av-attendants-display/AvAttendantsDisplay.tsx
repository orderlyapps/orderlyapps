import { WeekNavigation } from "@amodeo/proclaimer/ui/components/navigation/week-navigation/WeekNavigation";
import { AvMeetingSection } from "../av-meeting-section/AvMeetingSection.tsx";
import { MIDWEEK_AUDIO_VIDEO_IDS } from "../midweek-assignments-display/MidweekAssignmentsDisplay.tsx";
import { MIDWEEK_ATTENDANT_IDS } from "../midweek-attendants-display/MidweekAttendantsDisplay.tsx";
import { WEEKEND_AUDIO_VIDEO_IDS } from "../weekend-assignments-display/WeekendAssignmentsDisplay.tsx";
import { WEEKEND_ATTENDANT_IDS } from "../weekend-attendants-display/WeekendAttendantsDisplay.tsx";

export function AvAttendantsDisplay({ week_id }: { week_id: string }) {
  return (
    <>
      <WeekNavigation week_id={week_id} />
      <AvMeetingSection
        week_id={week_id}
        title="Midweek Audio & Video"
        assignment_ids={MIDWEEK_AUDIO_VIDEO_IDS}
        meeting_label="Midweek Meeting"
        edit_path_prefix="/schedules/midweek-meeting"
        show_empty
      />
      <AvMeetingSection
        week_id={week_id}
        title="Midweek Attendants"
        assignment_ids={MIDWEEK_ATTENDANT_IDS}
        meeting_label="Midweek Meeting"
        edit_path_prefix="/schedules/midweek-meeting"
        show_empty
      />
      <AvMeetingSection
        week_id={week_id}
        title="Weekend Audio & Video"
        assignment_ids={WEEKEND_AUDIO_VIDEO_IDS}
        meeting_label="Weekend Meeting"
        edit_path_prefix="/schedules/weekend-meeting"
        show_empty
      />
      <AvMeetingSection
        week_id={week_id}
        title="Weekend Attendants"
        assignment_ids={WEEKEND_ATTENDANT_IDS}
        meeting_label="Weekend Meeting"
        edit_path_prefix="/schedules/weekend-meeting"
        show_empty
      />
    </>
  );
}
