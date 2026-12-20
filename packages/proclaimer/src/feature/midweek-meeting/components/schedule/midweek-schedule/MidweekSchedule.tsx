import { useLiveQuery } from "@tanstack/react-db";
import { WeekNavigation } from "@amodeo/proclaimer/ui/components/navigation/week-navigation/WeekNavigation";
import { IonList, IonText } from "@ionic/react";
import { TextButton } from "@amodeo/proclaimer/ui/components/inputs/button/text/TextButton";
import { midweekMeetingDataCollection } from "../../../collections/midweek-meeting-data.ts";
import { midweekMeetingAssignmentCollection } from "../../../collections/midweek-meeting-assignment.ts";
import { midweekMeetingAssignmentIds } from "../../../schemas/midweek-meeting-assignment.ts";
import { publisherCollection, type Publisher } from "@amodeo/proclaimer/feature/publisher";
import type { MidweekMeetingData } from "../../../schemas/midweek-meeting-data.ts";
import type { MidweekMeetingAssignment } from "../../../schemas/midweek-meeting-assignment.ts";
import { getPublisherDisplayName } from "@amodeo/proclaimer/feature/publisher";
import type { MidweekScheduleProps } from "./types.ts";
import { Space } from "@amodeo/proclaimer/ui/components/layout/space/Space";
import { usePermissions } from "@amodeo/proclaimer/feature/permission";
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
import { hasAssignment } from "../../../utils/has-assignment.ts";

const ASSIGNMENT_IDS: ReadonlySet<string> = new Set(midweekMeetingAssignmentIds);

export function MidweekSchedule({ week_id, base_path }: MidweekScheduleProps) {
  const permissions = usePermissions();
  const can_edit = permissions.has_midweek_meeting_overseer;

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

  const show_school_2 = hasAssignment(assignments, "chairman_2");

  const { event: circuit_visit_event, is_loading: events_loading } = useCircuitVisitEvent(week_id);
  const { event: circuit_assembly_event } = useCircuitAssemblyEvent(week_id);
  const { event: convention_event } = useConventionEvent(week_id);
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

  const is_loading =
    allMeetingData === undefined ||
    allAssignments === undefined ||
    publishers === undefined ||
    events_loading;

  return (
    <>
      <WeekNavigation week_id={week_id} />
      <CircuitVisitBanner event={circuit_visit_event} overseer_name={overseer_name} />
      <CircuitAssemblyBanner event={circuit_assembly_event} />
      <ConventionBanner event={convention_event} />

      {is_loading ? (
        <MeetingProgramLoading />
      ) : meeting_replaced ? null : (
        <>
          {program.sections.map((section) => (
            <div key={section.id}>
              {section.title && <SectionHeader title={section.title} color={section.color} />}
              {section.blocks.map((block, blockIndex) => {
                const items = block.items.filter((item) => item.kind !== "song");
                return (
                  <div key={block.label ?? blockIndex}>
                    {block.label && <BlockLabel label={block.label} />}
                    <IonList inset lines="none" style={{ marginTop: 4 }}>
                      {items.map((item, itemIndex) => (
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
                        />
                      ))}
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
          {!show_school_2 && can_edit && !circuit_visit_event && (
            <IonList inset>
              <Space />
              <TextButton
                label="Add Second School"
                routerLink={`${base_path}/${week_id}/assignment/chairman_2`}
              />
            </IonList>
          )}
        </>
      )}
    </>
  );
}
