import { useLiveQuery } from "@tanstack/react-db";
import { addWeeks, format, parseISO } from "date-fns";
import { useStoredPublisher } from "@amodeo/proclaimer/feature/publisher";
import { OutlineExportButton } from "../../chairman/chairmans-outline/OutlineExportButton.tsx";
import { nextWeekSchoolGroups } from "../../chairman/chairmans-outline/outlineProgram.ts";
import { WeekNavigation } from "@amodeo/proclaimer/ui/components/navigation/week-navigation/WeekNavigation";
import { IonList, IonText } from "@ionic/react";
import { midweekMeetingDataCollection } from "../../../collections/midweek-meeting-data.ts";
import { midweekMeetingAssignmentCollection } from "../../../collections/midweek-meeting-assignment.ts";
import { midweekMeetingAssignmentIds } from "../../../schemas/midweek-meeting-assignment.ts";
import { publisherCollection, type Publisher } from "@amodeo/proclaimer/feature/publisher";
import type { MidweekMeetingData } from "../../../schemas/midweek-meeting-data.ts";
import type { MidweekMeetingAssignment } from "../../../schemas/midweek-meeting-assignment.ts";
import { getPublisherDisplayName } from "@amodeo/proclaimer/feature/publisher";
import type { MidweekScheduleProps } from "./types.ts";
import { usePermissions } from "@amodeo/proclaimer/feature/permission";
import { usePublisherPhoneLookup } from "@amodeo/proclaimer/feature/publisher-local";
import {
  buildChairmanAssignmentMessages,
  isUserMidweekChairman,
  smsUriWithBody,
} from "../../../utils/assignment-messages.ts";
import { CircuitVisitBanner } from "./components/event-banners/circuit-visit-banner/CircuitVisitBanner.tsx";
import { CircuitAssemblyBanner } from "./components/event-banners/circuit-assembly-banner/CircuitAssemblyBanner.tsx";
import { ConventionBanner } from "./components/event-banners/convention-banner/ConventionBanner.tsx";
import { SectionHeader } from "./components/section-header/SectionHeader.tsx";
import { BlockLabel } from "./components/block-label/BlockLabel.tsx";
import { MeetingItemRow } from "./components/meeting-item-row/MeetingItemRow.tsx";
import { MeetingProgramLoading } from "./components/meeting-program-loading/MeetingProgramLoading.tsx";
import { buildMeetingProgram } from "../../../utils/build-meeting-program.ts";
import { useCircuitVisitEvent } from "../../../hooks/use-circuit-visit-event.ts";
import { useCircuitAssemblyEvent } from "../../../hooks/use-circuit-assembly-event.ts";
import { useConventionEvent } from "../../../hooks/use-convention-event.ts";
import { useMemorialEvent, MemorialBanner } from "@amodeo/proclaimer/feature/event";

const ASSIGNMENT_IDS: ReadonlySet<string> = new Set(midweekMeetingAssignmentIds);

export function MidweekSchedule({ week_id, base_path }: MidweekScheduleProps) {
  const permissions = usePermissions();
  const publisher = useStoredPublisher();
  const next_week_id = format(addWeeks(parseISO(week_id), 1), "yyyy-MM-dd");
  const { event: next_assembly, is_loading: next_assembly_loading } =
    useCircuitAssemblyEvent(next_week_id);
  const { event: next_convention, is_loading: next_convention_loading } =
    useConventionEvent(next_week_id);
  const can_edit =
    permissions.has_midweek_meeting_overseer ||
    permissions.has_congregation_admin ||
    permissions.is_super_admin;

  const { data: allMeetingData } = useLiveQuery((q) =>
    q.from({ mmd: midweekMeetingDataCollection }),
  );

  const { data: allAssignments } = useLiveQuery((q) =>
    q.from({ ma: midweekMeetingAssignmentCollection }),
  );

  const { data: publishers } = useLiveQuery((q) => q.from({ p: publisherCollection }));

  const meetingData = (allMeetingData as MidweekMeetingData[] | undefined)?.filter(
    (m) => m.week_id === week_id,
  );
  const weekData = meetingData?.[0];
  const assignments = (allAssignments as MidweekMeetingAssignment[] | undefined)?.filter(
    (a) => a.week_id === week_id,
  );

  const { event: circuit_visit_event, is_loading: events_loading } = useCircuitVisitEvent(week_id);
  const { event: circuit_assembly_event, is_loading: assembly_loading } =
    useCircuitAssemblyEvent(week_id);
  const { event: convention_event, is_loading: convention_loading } = useConventionEvent(week_id);
  const { event: memorial_event, is_loading: memorial_loading } = useMemorialEvent(week_id);
  const meeting_replaced = Boolean(circuit_assembly_event || convention_event);

  const midweek_theme = circuit_visit_event?.details?.midweek_theme ?? "";
  const overseer = (publishers as Publisher[] | undefined)?.find(
    (p) => p.id === circuit_visit_event?.name,
  );
  const overseer_name = overseer ? getPublisherDisplayName(overseer) : undefined;
  const circuit_visit = circuit_visit_event
    ? {
        theme: midweek_theme || "Theme: TBC",
        overseer_name,
      }
    : undefined;

  const program = buildMeetingProgram({
    meeting: weekData,
    assignments,
    publishers: publishers as Publisher[] | undefined,
    circuit_visit,
  });

  const phone_lookup = usePublisherPhoneLookup();
  const is_chairman = isUserMidweekChairman(assignments ?? [], week_id, publisher?.id);
  const assignment_messages = is_chairman
    ? buildChairmanAssignmentMessages({
        program,
        week_id,
        assignments,
        publishers: publishers as Publisher[] | undefined,
        phone_lookup,
        current_publisher_id: publisher?.id,
      })
    : undefined;

  const is_loading =
    allMeetingData === undefined ||
    allAssignments === undefined ||
    publishers === undefined ||
    events_loading ||
    assembly_loading ||
    convention_loading ||
    memorial_loading;

  return (
    <>
      <WeekNavigation week_id={week_id} />
      <CircuitVisitBanner event={circuit_visit_event} overseer_name={overseer_name} />
      <CircuitAssemblyBanner event={circuit_assembly_event} />
      <ConventionBanner event={convention_event} />
      <MemorialBanner event={memorial_event} />

      {is_loading ? (
        <MeetingProgramLoading />
      ) : meeting_replaced ? null : (
        <>
          {program.has_meeting_data &&
            !next_assembly_loading &&
            !next_convention_loading &&
            publisher?.id &&
            is_chairman && (
              <OutlineExportButton
                week_id={week_id}
                program={program}
                publishers={(publishers ?? []) as Publisher[]}
                next_week_school_groups={nextWeekSchoolGroups(
                  next_assembly || next_convention
                    ? []
                    : ((allAssignments ?? []) as MidweekMeetingAssignment[]).filter(
                        (assignment) => assignment.week_id === next_week_id,
                      ),
                  (publishers ?? []) as Publisher[],
                )}
              />
            )}
          {program.sections.map((section) => (
            <div key={section.id}>
              {section.title && <SectionHeader title={section.title} color={section.color} />}
              {section.blocks.map((block, blockIndex) => {
                const items = block.items.filter((item) => item.kind !== "song");
                return (
                  <div key={block.label ?? blockIndex}>
                    {block.label && <BlockLabel label={block.label} />}
                    <IonList inset lines="none" style={{ marginTop: 4 }}>
                      {items.map((item, itemIndex) => {
                        const message = assignment_messages?.get(item.id);
                        return (
                          <MeetingItemRow
                            key={item.id}
                            item={{ ...item, subtitle: undefined }}
                            color={section.color}
                            is_last={itemIndex === items.length - 1}
                            href={
                              can_edit && !item.is_read_only && ASSIGNMENT_IDS.has(item.id)
                                ? `${base_path}/${week_id}/assignment/${item.id}`
                                : undefined
                            }
                            current_publisher_id={publisher?.id}
                            message_action={
                              message
                                ? {
                                    href: smsUriWithBody(message.phone, message.body),
                                    label: `Message ${message.name}`,
                                  }
                                : undefined
                            }
                          />
                        );
                      })}
                    </IonList>
                  </div>
                );
              })}
            </div>
          ))}
          {!program.has_meeting_data && (
            <div style={{ padding: "40px 24px", textAlign: "center" }}>
              <IonText color="medium">
                <p>No meeting information for this week yet.</p>
              </IonText>
            </div>
          )}
        </>
      )}
    </>
  );
}
