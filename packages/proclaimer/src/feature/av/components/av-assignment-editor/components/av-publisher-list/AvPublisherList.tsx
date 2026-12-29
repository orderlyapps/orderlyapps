import { useState } from "react";
import { useLiveQuery } from "@tanstack/react-db";
import { IonItem, IonLabel, IonList } from "@ionic/react";
import type { Publisher } from "@amodeo/proclaimer/feature/publisher";
import { getPublisherDisplayName } from "@amodeo/proclaimer/feature/publisher";
import { avAssignmentCollection } from "../../../../collections/av-assignment.ts";
import { midweekMeetingAssignmentCollection } from "../../../../../midweek-meeting/collections/midweek-meeting-assignment.ts";
import { weekendAssignmentCollection } from "@amodeo/proclaimer/feature/weekend";
import { speakerAssignmentCollection } from "@amodeo/proclaimer/feature/speaker";
import type { AvAssignment, AvAssignmentID } from "../../../../schemas/av-assignment.ts";
import type { MidweekMeetingAssignment } from "../../../../../midweek-meeting/schemas/midweek-meeting-assignment.ts";
import type { WeekendAssignment } from "@amodeo/proclaimer/feature/weekend";
import type { SpeakerAssignment } from "@amodeo/proclaimer/feature/speaker";
import type { AvParticipation } from "../../../../schemas/av-participation.ts";
import type { AvParticipationType } from "../../../../utils/av-participation-type-labels.ts";
import { eligibleAvPublishers } from "../../../../utils/av-assignments.ts";
import {
  sortWeekendPublishersByStats,
  weekendSameTypeStatLabelFor,
  weekendStatLabelFor,
  type WeekendAssignmentStats,
  type WeekendSortBy,
} from "@amodeo/proclaimer/feature/weekend";
import { AvConfirmModal } from "../av-confirm-modal/AvConfirmModal.tsx";

const statsGridStyle = {
  display: "grid",
  gridTemplateColumns: "40px 40px",
  gap: 8,
  textAlign: "right",
} as const;

interface AvPublisherListProps {
  publishers: Publisher[];
  selected_id: string | undefined;
  participation_type: AvParticipationType;
  participation_types: Map<string, Set<AvParticipationType>>;
  stats: Map<string, WeekendAssignmentStats>;
  sort_by: WeekendSortBy;
  week_id: string;
  assignment_id: AvAssignmentID;
  congregation_id?: string;
  participations: AvParticipation[];
  assignment_label: string;
  on_select: (publisher: Publisher) => void;
  on_remove_participant: (publisher_id: string) => void;
}

export function AvPublisherList({
  publishers,
  selected_id,
  participation_type,
  participation_types,
  stats,
  sort_by,
  week_id,
  assignment_id,
  congregation_id,
  participations,
  assignment_label,
  on_select,
  on_remove_participant,
}: AvPublisherListProps) {
  const [confirm_publisher, set_confirm_publisher] = useState<Publisher | undefined>(undefined);

  const { data: allAvAssignments } = useLiveQuery((q) => q.from({ aa: avAssignmentCollection }));
  const { data: allMidweekAssignments } = useLiveQuery((q) =>
    q.from({ ma: midweekMeetingAssignmentCollection }),
  );
  const { data: allWeekendAssignments } = useLiveQuery((q) =>
    q.from({ wa: weekendAssignmentCollection }),
  );
  const { data: allSpeakerAssignments } = useLiveQuery((q) =>
    q.from({ sa: speakerAssignmentCollection }),
  );

  const is_midweek = assignment_id.includes("midweek");

  const busyPublisherIds = new Set<string>();

  ((allAvAssignments as AvAssignment[] | undefined) ?? [])
    .filter(
      (a) =>
        a.week_id === week_id &&
        a.participant_id &&
        a.assignment_id.includes(is_midweek ? "midweek" : "weekend"),
    )
    .forEach((a) => busyPublisherIds.add(a.participant_id));

  if (is_midweek) {
    ((allMidweekAssignments as MidweekMeetingAssignment[] | undefined) ?? [])
      .filter((a) => a.week_id === week_id && a.participant_id)
      .forEach((a) => busyPublisherIds.add(a.participant_id));
  } else {
    ((allWeekendAssignments as WeekendAssignment[] | undefined) ?? [])
      .filter(
        (a) =>
          a.week_id === week_id &&
          a.participant_id &&
          (!congregation_id || a.congregation_id === congregation_id),
      )
      .forEach((a) => busyPublisherIds.add(a.participant_id));
    ((allSpeakerAssignments as SpeakerAssignment[] | undefined) ?? [])
      .filter((a) => a.week_id === week_id && a.speaker_id)
      .forEach((a) => busyPublisherIds.add(a.speaker_id));
  }

  const eligible = eligibleAvPublishers(
    publishers,
    participation_types,
    participation_type,
    congregation_id,
  );

  if (eligible.length === 0) {
    return (
      <IonList inset>
        <IonItem lines="none">
          <IonLabel color="medium">No AV participants for this role yet.</IonLabel>
        </IonItem>
      </IonList>
    );
  }

  const sorted = sortWeekendPublishersByStats(eligible, stats, sort_by);

  return (
    <>
      <IonList inset>
        <IonItem lines="none">
          <IonLabel color="medium" style={{ fontWeight: 700 }}>
            {eligible.length} participants
          </IonLabel>
          <div
            slot="end"
            style={{
              ...statsGridStyle,
              color: "var(--ion-color-medium)",
              fontSize: 12,
            }}
          >
            <span>This</span>
            <span>Any</span>
          </div>
        </IonItem>
      </IonList>
      <IonList inset>
        {sorted.map((publisher, index) => {
          const publisher_id = publisher.id ?? "";
          const selected = selected_id === publisher_id;
          const has_week_assignment = busyPublisherIds.has(publisher_id);
          const this_stat_label = weekendSameTypeStatLabelFor(publisher_id, stats) ?? "—";
          const any_stat_label = weekendStatLabelFor(publisher_id, stats) ?? "—";
          return (
            <IonItem
              key={publisher_id}
              button
              detail={false}
              lines={index === sorted.length - 1 ? "none" : "inset"}
              onClick={() => set_confirm_publisher(publisher)}
            >
              <IonLabel
                color={selected ? "primary" : has_week_assignment ? "warning" : undefined}
                style={selected ? { fontSize: 17, fontWeight: 700 } : undefined}
              >
                {getPublisherDisplayName(publisher)}
              </IonLabel>
              <div slot="end" style={{ ...statsGridStyle, fontSize: 14 }}>
                <span style={{ fontWeight: sort_by === "same_type" ? 700 : undefined }}>
                  {this_stat_label}
                </span>
                <span style={{ fontWeight: sort_by !== "same_type" ? 700 : undefined }}>
                  {any_stat_label}
                </span>
              </div>
            </IonItem>
          );
        })}
      </IonList>
      <AvConfirmModal
        is_open={confirm_publisher !== undefined}
        publisher={confirm_publisher}
        assignment_label={assignment_label}
        participation_type={participation_type}
        participations={participations}
        week_id={week_id}
        av_assignments={(allAvAssignments as AvAssignment[] | undefined) ?? []}
        weekend_assignments={(allWeekendAssignments as WeekendAssignment[] | undefined) ?? []}
        speaker_assignments={(allSpeakerAssignments as SpeakerAssignment[] | undefined) ?? []}
        meeting={is_midweek ? "midweek" : "weekend"}
        midweek_assignments={
          (allMidweekAssignments as MidweekMeetingAssignment[] | undefined) ?? []
        }
        on_dismiss={() => set_confirm_publisher(undefined)}
        on_confirm={() => {
          if (confirm_publisher) {
            on_select(confirm_publisher);
          }
        }}
        on_remove_participant={on_remove_participant}
      />
    </>
  );
}
