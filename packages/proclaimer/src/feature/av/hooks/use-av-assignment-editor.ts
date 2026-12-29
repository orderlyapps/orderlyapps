import { useLiveQuery } from "@tanstack/react-db";
import { avAssignmentCollection } from "../collections/av-assignment.ts";
import { avParticipationCollection } from "../collections/av-participation.ts";
import {
  avAssignmentIDs,
  type AvAssignment,
  type AvAssignmentID,
} from "../schemas/av-assignment.ts";
import type { AvParticipation } from "../schemas/av-participation.ts";
import { avParticipationTypeMap } from "../utils/av-participation-type-map.ts";
import type { AvParticipationType } from "../utils/av-participation-type-labels.ts";
import { avAssignmentItemInfo, type AvAssignmentItemInfo } from "../utils/av-assignments.ts";
import { publisherCollection, type Publisher } from "@amodeo/proclaimer/feature/publisher";
import { useStoredCongregation } from "@amodeo/proclaimer/feature/congregation";
import {
  weekendAssignmentCollection,
  type WeekendAssignment,
  type WeekendStatEvent,
} from "@amodeo/proclaimer/feature/weekend";
import {
  speakerAssignmentCollection,
  type SpeakerAssignment,
} from "@amodeo/proclaimer/feature/speaker";
import { midweekMeetingAssignmentCollection } from "../../midweek-meeting/collections/midweek-meeting-assignment.ts";
import type { MidweekMeetingAssignment } from "../../midweek-meeting/schemas/midweek-meeting-assignment.ts";
import { makeCompositeKey } from "@amodeo/proclaimer/database/util/composite-key";
import { buildWeekendStatEvents } from "@amodeo/proclaimer/feature/weekend";

interface UseAvAssignmentEditorProps {
  week_id: string;
  assignment_id: string;
  /** Gate from usePermissions — when false the write handlers are inert. */
  can_edit: boolean;
}

export function useAvAssignmentEditor({
  week_id,
  assignment_id,
  can_edit,
}: UseAvAssignmentEditorProps) {
  const congregation = useStoredCongregation();
  const congregation_id = congregation?.id;

  const {
    data: av_rows,
    isLoading: is_loading_av,
    isError: is_av_error,
  } = useLiveQuery((q) => q.from({ aa: avAssignmentCollection }));

  const {
    data: participation_rows,
    isLoading: is_loading_participations,
    isError: is_participations_error,
  } = useLiveQuery((q) => q.from({ ap: avParticipationCollection }));

  const {
    data: publisher_rows,
    isLoading: is_loading_publishers,
    isError: is_publishers_error,
  } = useLiveQuery((q) => q.from({ p: publisherCollection }));

  const {
    data: weekend_rows,
    isLoading: is_loading_weekend,
    isError: is_weekend_error,
  } = useLiveQuery((q) => q.from({ wa: weekendAssignmentCollection }));

  const {
    data: speaker_rows,
    isLoading: is_loading_speakers,
    isError: is_speakers_error,
  } = useLiveQuery((q) => q.from({ sa: speakerAssignmentCollection }));

  const {
    data: midweek_rows,
    isLoading: is_loading_midweek,
    isError: is_midweek_error,
  } = useLiveQuery((q) => q.from({ mma: midweekMeetingAssignmentCollection }));

  const av_assignments = (av_rows as AvAssignment[] | undefined) ?? [];
  const participations = (participation_rows as AvParticipation[] | undefined) ?? [];
  const all_publishers = (publisher_rows as Publisher[] | undefined) ?? [];
  const weekend_assignments = (weekend_rows as WeekendAssignment[] | undefined) ?? [];
  const speaker_assignments = (speaker_rows as SpeakerAssignment[] | undefined) ?? [];
  const midweek_assignments = (midweek_rows as MidweekMeetingAssignment[] | undefined) ?? [];

  const typed_assignment_id = (avAssignmentIDs as readonly string[]).includes(assignment_id)
    ? (assignment_id as AvAssignmentID)
    : undefined;

  const participation_id: AvParticipationType | undefined = typed_assignment_id
    ? avParticipationTypeMap[typed_assignment_id]
    : undefined;

  const item: AvAssignmentItemInfo = avAssignmentItemInfo(assignment_id);

  const publishers = congregation_id
    ? all_publishers.filter((p) => p.congregation_id === congregation_id)
    : all_publishers;

  const local_av_assignments = congregation_id
    ? av_assignments.filter((a) => a.congregation_id === congregation_id)
    : av_assignments;

  const local_weekend_assignments = congregation_id
    ? weekend_assignments.filter((a) => a.congregation_id === congregation_id)
    : weekend_assignments;

  const stat_events: WeekendStatEvent[] = buildWeekendStatEvents({
    weekend_assignments: local_weekend_assignments,
    speaker_assignments,
    av_assignments,
    midweek_assignments,
    meeting: typed_assignment_id?.includes("midweek") ? "midweek" : "weekend",
    congregation_id,
  });

  const assignment = local_av_assignments.find(
    (a) => a.week_id === week_id && a.assignment_id === assignment_id,
  );

  const assignee = publishers.find((p) => p.id === assignment?.participant_id);

  function select_assignee(publisher_id: string) {
    if (!can_edit || !congregation_id || !typed_assignment_id) return;
    const key = makeCompositeKey(assignment_id, congregation_id, week_id);
    if (avAssignmentCollection.get(key)) {
      avAssignmentCollection.update(key, (draft) => {
        draft.participant_id = publisher_id;
      });
    } else {
      avAssignmentCollection.insert({
        assignment_id: typed_assignment_id,
        congregation_id,
        week_id,
        participant_id: publisher_id,
      });
    }
  }

  function remove_assignee() {
    if (!can_edit || !congregation_id) return;
    const key = makeCompositeKey(assignment_id, congregation_id, week_id);
    if (avAssignmentCollection.get(key)) {
      avAssignmentCollection.delete(key);
    }
  }

  function remove_participant(publisher_id: string) {
    if (!can_edit || !participation_id) return;
    const key = makeCompositeKey(publisher_id, participation_id);
    if (avParticipationCollection.get(key)) {
      avParticipationCollection.delete(key);
    }
  }

  function retry() {
    void avAssignmentCollection.utils.refetch();
    void avParticipationCollection.utils.refetch();
    void publisherCollection.utils.refetch();
    void weekendAssignmentCollection.utils.refetch();
    void speakerAssignmentCollection.utils.refetch();
    void midweekMeetingAssignmentCollection.utils.refetch();
  }

  const is_loading =
    is_loading_av ||
    is_loading_participations ||
    is_loading_publishers ||
    is_loading_weekend ||
    is_loading_speakers ||
    is_loading_midweek;
  const is_error =
    is_av_error ||
    is_participations_error ||
    is_publishers_error ||
    is_weekend_error ||
    is_speakers_error ||
    is_midweek_error;

  return {
    is_loading,
    is_error,
    retry,
    congregation_id,
    item,
    participation_id,
    assignment,
    assignee,
    publishers,
    participations,
    stat_events,
    select_assignee,
    remove_assignee,
    remove_participant,
  };
}
