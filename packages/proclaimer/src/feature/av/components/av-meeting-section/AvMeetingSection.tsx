import { and, eq, inArray, useLiveQuery } from "@tanstack/react-db";
import { IonList } from "@ionic/react";
import { avAssignmentCollection } from "../../collections/av-assignment.ts";
import { avAssignmentLabels, type AvAssignmentID } from "../../schemas/av-assignment.ts";
import {
  publisherCollection,
  getPublisherDisplayName,
  useStoredPublisher,
} from "@amodeo/proclaimer/feature/publisher";
import { useStoredCongregation } from "@amodeo/proclaimer/feature/congregation";
import { usePermissions } from "@amodeo/proclaimer/feature/permission";
import { usePublisherPhoneLookup } from "@amodeo/proclaimer/feature/publisher-local";
import { getTheocraticWeekLabel } from "@amodeo/proclaimer/util/date/getTheocraticWeekLabel";
import {
  buildAssignmentConfirmationBody,
  smsUriWithBody,
} from "../../../midweek-meeting/utils/assignment-messages.ts";
import { MeetingItemRow } from "../../../midweek-meeting/components/schedule/midweek-schedule/components/meeting-item-row/MeetingItemRow.tsx";
import { SectionHeader } from "../../../midweek-meeting/components/schedule/midweek-schedule/components/section-header/SectionHeader.tsx";

export function AvMeetingSection({
  week_id,
  title,
  assignment_ids,
  meeting_label = "Midweek Meeting",
  edit_path_prefix,
  show_empty = false,
}: {
  week_id: string;
  title: string;
  assignment_ids: AvAssignmentID[];
  meeting_label?: string;
  edit_path_prefix?: string;
  /** When true, the section renders even if nobody is assigned yet. */
  show_empty?: boolean;
}) {
  const congregation_id = useStoredCongregation()?.id;
  const permissions = usePermissions();
  const publisher = useStoredPublisher();
  const phone_lookup = usePublisherPhoneLookup();
  const can_edit =
    permissions.has_av_overseer || permissions.has_congregation_admin || permissions.is_super_admin;
  const can_message = can_edit;
  const week_label = getTheocraticWeekLabel(week_id, { format: "week-range-capital-case" });
  const { data: assignments } = useLiveQuery(
    (q) =>
      q
        .from({ av: avAssignmentCollection })
        .leftJoin({ p: publisherCollection }, ({ av, p }) => eq(av.participant_id, p!.id))
        .where(({ av }) =>
          and(
            eq(av.week_id, week_id),
            eq(av.congregation_id, congregation_id ?? ""),
            inArray(av.assignment_id, assignment_ids),
          ),
        )
        .select(({ av, p }) => ({
          assignment_id: av.assignment_id,
          participant_id: av.participant_id,
          first_name: p?.first_name,
          last_name: p?.last_name,
          display_name: p?.display_name,
        })),
    [week_id, congregation_id, assignment_ids],
  );

  if (assignments === undefined || (!show_empty && assignments.length === 0)) return null;

  return (
    <>
      <SectionHeader title={title} color="medium" />
      <IonList inset lines="none" style={{ marginTop: 4 }}>
        {assignment_ids.map((id, index) => {
          const assignment = assignments.find((assignment) => assignment.assignment_id === id);
          const microphone_number = id.match(/^microphone_(\d)_/)?.[1];
          const assignee =
            assignment?.first_name && assignment.last_name
              ? getPublisherDisplayName({
                  first_name: assignment.first_name,
                  last_name: assignment.last_name,
                  display_name: assignment.display_name,
                })
              : undefined;
          const item_title = microphone_number
            ? `Microphone ${microphone_number}`
            : avAssignmentLabels[id];
          const participant_id = assignment?.participant_id;
          const message =
            can_message && participant_id && participant_id !== publisher?.id
              ? {
                  href: smsUriWithBody(
                    phone_lookup(participant_id) ?? undefined,
                    buildAssignmentConfirmationBody({
                      name: assignment?.display_name?.trim() || assignment?.first_name || "there",
                      assignment: item_title,
                      details: `${week_label}\n${meeting_label}\n${title} — ${item_title}`,
                    }),
                  ),
                  label: `Message ${assignee ?? "assignee"}`,
                }
              : undefined;
          return (
            <MeetingItemRow
              key={id}
              item={{
                id,
                kind: "role",
                title: item_title,
                assignee,
                assignee_publisher_id: participant_id,
              }}
              color="medium"
              is_last={index === assignment_ids.length - 1}
              href={
                can_edit && edit_path_prefix
                  ? `${edit_path_prefix}/${week_id}/av-assignment/${id}`
                  : undefined
              }
              current_publisher_id={publisher?.id}
              message_action={message}
            />
          );
        })}
      </IonList>
    </>
  );
}
