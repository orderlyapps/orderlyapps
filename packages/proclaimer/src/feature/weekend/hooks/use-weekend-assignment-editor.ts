import { useLiveQuery } from "@tanstack/react-db";
import { weekendAssignmentCollection } from "../collections/weekend-assignment.ts";
import { weekendParticipationCollection } from "../collections/weekend-participation.ts";
import {
  weekendAssignmentIDs,
  type WeekendAssignment,
  type WeekendAssignmentID,
} from "../schemas/weekend-assignment.ts";
import type { WeekendParticipation } from "../schemas/weekend-participation.ts";
import { publisherCollection, type Publisher } from "@amodeo/proclaimer/feature/publisher";
import { useStoredCongregation } from "@amodeo/proclaimer/feature/congregation";
import { avAssignmentCollection, type AvAssignment } from "@amodeo/proclaimer/feature/av";
import {
  speakerAssignmentCollection,
  type SpeakerAssignment,
} from "@amodeo/proclaimer/feature/speaker";
import { makeCompositeKey } from "@amodeo/proclaimer/database/util/composite-key";
import {
  buildWeekendStatEvents,
  weekendAssignmentItemInfo,
  type WeekendAssignmentItemInfo,
  type WeekendStatEvent,
} from "../utils/weekend-assignments.ts";

interface UseWeekendAssignmentEditorProps {
  week_id: string;
  assignment_id: string;
  /** Gate from usePermissions — when false the write handlers are inert. */
  can_edit: boolean;
}

export function useWeekendAssignmentEditor({
  week_id,
  assignment_id,
  can_edit,
}: UseWeekendAssignmentEditorProps) {
  const congregation = useStoredCongregation();
  const congregation_id = congregation?.id;

  const {
    data: assignment_rows,
    isLoading: is_loading_assignments,
    isError: is_assignments_error,
  } = useLiveQuery((q) => q.from({ wa: weekendAssignmentCollection }));

  const {
    data: publisher_rows,
    isLoading: is_loading_publishers,
    isError: is_publishers_error,
  } = useLiveQuery((q) => q.from({ p: publisherCollection }));

  const {
    data: participation_rows,
    isLoading: is_loading_participations,
    isError: is_participations_error,
  } = useLiveQuery((q) => q.from({ wp: weekendParticipationCollection }));

  const {
    data: av_rows,
    isLoading: is_loading_av,
    isError: is_av_error,
  } = useLiveQuery((q) => q.from({ aa: avAssignmentCollection }));

  const {
    data: speaker_rows,
    isLoading: is_loading_speakers,
    isError: is_speakers_error,
  } = useLiveQuery((q) => q.from({ sa: speakerAssignmentCollection }));

  const assignments = (assignment_rows as WeekendAssignment[] | undefined) ?? [];
  const all_publishers = (publisher_rows as Publisher[] | undefined) ?? [];
  const participations = (participation_rows as WeekendParticipation[] | undefined) ?? [];
  const av_assignments = (av_rows as AvAssignment[] | undefined) ?? [];
  const speaker_assignments = (speaker_rows as SpeakerAssignment[] | undefined) ?? [];

  const participation_id = (weekendAssignmentIDs as readonly string[]).includes(assignment_id)
    ? (assignment_id as WeekendAssignmentID)
    : undefined;

  const item: WeekendAssignmentItemInfo = weekendAssignmentItemInfo(assignment_id);

  const publishers = congregation_id
    ? all_publishers.filter((p) => p.congregation_id === congregation_id)
    : all_publishers;

  const local_assignments = congregation_id
    ? assignments.filter((a) => a.congregation_id === congregation_id)
    : assignments;

  const stat_events: WeekendStatEvent[] = buildWeekendStatEvents({
    weekend_assignments: local_assignments,
    speaker_assignments,
    av_assignments,
    meeting: "weekend",
    congregation_id,
  });

  const assignment = local_assignments.find(
    (a) => a.week_id === week_id && a.assignment_id === assignment_id,
  );

  const assignee = publishers.find((p) => p.id === assignment?.participant_id);

  const week_assignment_ids = new Set(
    local_assignments.filter((a) => a.week_id === week_id).map((a) => a.participant_id),
  );

  function select_assignee(publisher_id: string) {
    if (!can_edit || !congregation_id || !participation_id) return;
    const key = makeCompositeKey(assignment_id, congregation_id, week_id);
    if (weekendAssignmentCollection.get(key)) {
      weekendAssignmentCollection.update(key, (draft) => {
        draft.participant_id = publisher_id;
      });
    } else {
      weekendAssignmentCollection.insert({
        assignment_id: participation_id,
        congregation_id,
        week_id,
        participant_id: publisher_id,
      });
    }
  }

  function remove_assignee() {
    if (!can_edit || !congregation_id || !participation_id) return;
    const key = makeCompositeKey(assignment_id, congregation_id, week_id);
    if (weekendAssignmentCollection.get(key)) {
      weekendAssignmentCollection.delete(key);
    }
  }

  function remove_participant(publisher_id: string) {
    if (!can_edit || !participation_id) return;
    const key = makeCompositeKey(publisher_id, participation_id);
    if (weekendParticipationCollection.get(key)) {
      weekendParticipationCollection.delete(key);
    }
  }

  function retry() {
    void weekendAssignmentCollection.utils.refetch();
    void publisherCollection.utils.refetch();
    void weekendParticipationCollection.utils.refetch();
    void avAssignmentCollection.utils.refetch();
    void speakerAssignmentCollection.utils.refetch();
  }

  const is_loading =
    is_loading_assignments ||
    is_loading_publishers ||
    is_loading_participations ||
    is_loading_av ||
    is_loading_speakers;
  const is_error =
    is_assignments_error ||
    is_publishers_error ||
    is_participations_error ||
    is_av_error ||
    is_speakers_error;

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
    week_assignment_ids,
    select_assignee,
    remove_assignee,
    remove_participant,
  };
}
