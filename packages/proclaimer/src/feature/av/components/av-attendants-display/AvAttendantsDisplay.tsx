import { WeekNavigation } from "@amodeo/proclaimer/ui/components/navigation/week-navigation/WeekNavigation";
import {
  useCircuitAssemblyEvent,
  useConventionEvent,
} from "@amodeo/proclaimer/feature/midweek-meeting";
import { AvMeetingSection } from "../av-meeting-section/AvMeetingSection.tsx";
import { MeetingsReplacedBanner } from "./components/meetings-replaced-banner/MeetingsReplacedBanner.tsx";
import { MIDWEEK_AUDIO_VIDEO_IDS } from "../midweek-assignments-display/MidweekAssignmentsDisplay.tsx";
import { MIDWEEK_ATTENDANT_IDS } from "../midweek-attendants-display/MidweekAttendantsDisplay.tsx";
import { WEEKEND_AUDIO_VIDEO_IDS } from "../weekend-assignments-display/WeekendAssignmentsDisplay.tsx";
import { WEEKEND_ATTENDANT_IDS } from "../weekend-attendants-display/WeekendAttendantsDisplay.tsx";

export function AvAttendantsDisplay({ week_id }: { week_id: string }) {
  const { event: assembly_event, is_loading: assembly_loading } = useCircuitAssemblyEvent(week_id);
  const { event: convention_event, is_loading: convention_loading } = useConventionEvent(week_id);

  // A circuit assembly or convention replaces both meetings. The banner shows
  // regardless, but sections that already have assignments still render so
  // overseers can see (and clear) them.
  const replacement_event = assembly_event ?? convention_event;
  const meetings_replaced = Boolean(replacement_event);
  const events_loading = assembly_loading || convention_loading;
  const show_empty = !meetings_replaced;

  return (
    <>
      <WeekNavigation week_id={week_id} />
      <MeetingsReplacedBanner
        event={replacement_event}
        title={replacement_event?.type === "circuit_assembly" ? "Circuit Assembly" : "Convention"}
      />
      {!events_loading && (
        <>
          <AvMeetingSection
            week_id={week_id}
            title="Midweek Audio & Video"
            assignment_ids={MIDWEEK_AUDIO_VIDEO_IDS}
            meeting_label="Midweek Meeting"
            edit_path_prefix="/schedules/midweek-meeting"
            show_empty={show_empty}
          />
          <AvMeetingSection
            week_id={week_id}
            title="Midweek Attendants"
            assignment_ids={MIDWEEK_ATTENDANT_IDS}
            meeting_label="Midweek Meeting"
            edit_path_prefix="/schedules/midweek-meeting"
            show_empty={show_empty}
          />
          <AvMeetingSection
            week_id={week_id}
            title="Weekend Audio & Video"
            assignment_ids={WEEKEND_AUDIO_VIDEO_IDS}
            meeting_label="Weekend Meeting"
            edit_path_prefix="/schedules/weekend-meeting"
            show_empty={show_empty}
          />
          <AvMeetingSection
            week_id={week_id}
            title="Weekend Attendants"
            assignment_ids={WEEKEND_ATTENDANT_IDS}
            meeting_label="Weekend Meeting"
            edit_path_prefix="/schedules/weekend-meeting"
            show_empty={show_empty}
          />
        </>
      )}
    </>
  );
}
