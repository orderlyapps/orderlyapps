import { useMemo, useState } from "react";
import { IonButton, IonContent, IonHeader, IonList, IonNote } from "@ionic/react";
import { LabelValueItem } from "@amodeo/proclaimer/ui/components/display/data/label-value/LabelValueItem";
import { Space } from "@amodeo/proclaimer/ui/components/layout/space/Space";
import { Spinner } from "@amodeo/proclaimer/ui/components/display/spinner/Spinner";
import { usePermissions } from "@amodeo/proclaimer/feature/permission";
import type { Publisher } from "@amodeo/proclaimer/feature/publisher";
import { useWeekendAssignmentEditor } from "../../../hooks/use-weekend-assignment-editor.ts";
import {
  computeWeekendAssignmentStats,
  weekendParticipationTypesByPublisher,
  weekendStatTypes,
  type WeekendSortBy,
  type WeekendStatType,
} from "../../../utils/weekend-assignments.ts";
import { WeekendAssignedPublisher } from "./components/weekend-assigned-publisher/WeekendAssignedPublisher.tsx";
import { WeekendListOptions } from "./components/weekend-list-options/WeekendListOptions.tsx";
import { WeekendPublisherList } from "./components/weekend-publisher-list/WeekendPublisherList.tsx";

interface WeekendAssignmentDetailContentProps {
  week_id: string;
  assignment_id: string;
}

export function WeekendAssignmentDetailContent({
  week_id,
  assignment_id,
}: WeekendAssignmentDetailContentProps) {
  const permissions = usePermissions();
  const can_edit =
    permissions.has_weekend || permissions.has_congregation_admin || permissions.is_super_admin;

  const {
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
  } = useWeekendAssignmentEditor({ week_id, assignment_id, can_edit });

  const [sort_by, set_sort_by] = useState<WeekendSortBy>("any");
  const [stat_types, set_stat_types] = useState<WeekendStatType[]>([...weekendStatTypes]);

  const participation_types = useMemo(
    () => weekendParticipationTypesByPublisher(participations),
    [participations],
  );

  const stats = useMemo(
    () =>
      participation_id
        ? computeWeekendAssignmentStats(stat_events, week_id, participation_id, stat_types)
        : new Map(),
    [stat_events, participation_id, stat_types, week_id],
  );

  const assignment_label = `${item.title}${item.subtitle ? ` (${item.subtitle})` : ""}`;

  function handleSelect(publisher: Publisher) {
    if (publisher.id) {
      select_assignee(publisher.id);
    }
  }

  if (is_error) {
    return (
      <div style={{ padding: "40px 24px", textAlign: "center" }}>
        <IonNote color="danger">Failed to load the assignment.</IonNote>
        <div>
          <IonButton fill="clear" size="small" onClick={retry}>
            Try Again
          </IonButton>
        </div>
      </div>
    );
  }

  if (is_loading) {
    return <Spinner centered />;
  }

  if (!participation_id) {
    return (
      <div style={{ padding: "40px 24px", textAlign: "center" }}>
        <IonNote color="medium">Unknown weekend assignment.</IonNote>
      </div>
    );
  }

  return (
    <>
      <IonHeader>
        <IonList>
          <LabelValueItem label={item.title} />
        </IonList>
        <WeekendAssignedPublisher
          label="Assigned"
          assignee={assignee}
          can_edit={can_edit}
          on_delete={remove_assignee}
        />
      </IonHeader>
      <IonContent className="content-wide remove-top-padding remove-bottom-padding">
        <Space />
        <WeekendListOptions
          assignment_id={assignment_id}
          participation_id={participation_id}
          can_edit={can_edit}
          sort_by={sort_by}
          stat_types={stat_types}
          on_sort_by_change={set_sort_by}
          on_stat_types_change={set_stat_types}
        />
        <WeekendPublisherList
          publishers={publishers}
          selected_id={assignment?.participant_id}
          participation_id={participation_id}
          participation_types={participation_types}
          stats={stats}
          week_assignment_ids={week_assignment_ids}
          week_id={week_id}
          sort_by={sort_by}
          congregation_id={congregation_id}
          participations={participations}
          assignment_label={assignment_label}
          on_select={handleSelect}
          on_remove_participant={remove_participant}
        />
      </IonContent>
    </>
  );
}
