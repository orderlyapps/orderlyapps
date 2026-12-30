import { useLiveQuery } from "@tanstack/react-db";
import { IonIcon, IonItem, IonLabel, IonList, IonText } from "@ionic/react";
import { addOutline } from "ionicons/icons";
import { WeekNavigation } from "@amodeo/proclaimer/ui/components/navigation/week-navigation/WeekNavigation";
import {
  publisherCollection,
  useStoredPublisher,
  type Publisher,
} from "@amodeo/proclaimer/feature/publisher";
import {
  congregationCollection,
  useStoredCongregation,
  type Congregation,
} from "@amodeo/proclaimer/feature/congregation";
import {
  outlineCollection,
  speakerAssignmentCollection,
  type Outline,
  type SpeakerAssignment,
} from "@amodeo/proclaimer/feature/speaker";
import { usePermissions } from "@amodeo/proclaimer/feature/permission";
import { usePublisherPhoneLookup } from "@amodeo/proclaimer/feature/publisher-local";
import {
  BlockLabel,
  MeetingItemRow,
  MeetingProgramLoading,
  SectionHeader,
  useCircuitAssemblyEvent,
  useCircuitVisitEvent,
  useConventionEvent,
  type MeetingProgramItem,
} from "@amodeo/proclaimer/feature/midweek-meeting";
import { smsUriWithBody } from "../../../midweek-meeting/utils/assignment-messages.ts";
import { weekendAssignmentCollection } from "../../collections/weekend-assignment.ts";
import type { WeekendAssignment } from "../../schemas/weekend-assignment.ts";
import {
  buildWeekendProgram,
  parseOutgoingAssignmentId,
  publicTalkAssignmentId,
} from "../../utils/build-weekend-program.ts";
import { buildWeekendAssignmentMessages } from "../../utils/weekend-assignment-messages.ts";
import { CircuitVisitBanner } from "./components/event-banners/circuit-visit-banner/CircuitVisitBanner.tsx";
import { WeekendMeetingReplacementBanner } from "./components/event-banners/weekend-meeting-replacement-banner/WeekendMeetingReplacementBanner.tsx";
import { useMemorialEvent, MemorialBanner } from "@amodeo/proclaimer/feature/event";

const WEEKEND_ASSIGNMENT_IDS: ReadonlySet<string> = new Set(["chairman", "reader"]);

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function publisherName(publisher: Publisher | undefined): string | undefined {
  if (!publisher) {
    return undefined;
  }
  const first = publisher.display_name?.trim() || publisher.first_name;
  return `${first} ${publisher.last_name}`.trim();
}

function weekendAssignmentHref(
  item: MeetingProgramItem,
  week_id: string,
  can_edit_weekend: boolean,
  can_edit_public_talk: boolean,
  can_edit_outgoing: boolean,
): string | undefined {
  if (item.is_read_only) {
    return undefined;
  }
  const outgoing = parseOutgoingAssignmentId(item.id);
  if (outgoing) {
    return can_edit_outgoing && outgoing.host_congregation_id
      ? `/schedules/weekend-meeting/${week_id}/add-outgoing-speaker/${outgoing.host_congregation_id}`
      : undefined;
  }
  if (item.id === publicTalkAssignmentId) {
    return can_edit_public_talk ? `/schedules/weekend-meeting/${week_id}/public-talk` : undefined;
  }
  if (WEEKEND_ASSIGNMENT_IDS.has(item.id)) {
    return can_edit_weekend
      ? `/schedules/weekend-meeting/${week_id}/assignment/${item.id}`
      : undefined;
  }
  return undefined;
}

export function WeekendSchedule({ week_id }: { week_id: string }) {
  const permissions = usePermissions();
  const publisher = useStoredPublisher();
  const congregation = useStoredCongregation();
  const congregation_id = congregation?.id;

  const can_edit_weekend =
    permissions.has_weekend || permissions.has_congregation_admin || permissions.is_super_admin;
  const can_edit_public_talk =
    permissions.has_speaker || permissions.has_congregation_admin || permissions.is_super_admin;
  const can_edit_outgoing = can_edit_public_talk;
  const can_message_assignments =
    permissions.has_weekend ||
    permissions.has_speaker ||
    permissions.has_congregation_admin ||
    permissions.is_super_admin;

  const { data: allSpeakerAssignments } = useLiveQuery((q) =>
    q.from({ sa: speakerAssignmentCollection }),
  );
  const { data: allWeekendAssignments } = useLiveQuery((q) =>
    q.from({ wa: weekendAssignmentCollection }),
  );
  const { data: allOutlines } = useLiveQuery((q) => q.from({ o: outlineCollection }));
  const { data: allPublishers } = useLiveQuery((q) => q.from({ p: publisherCollection }));
  const { data: allCongregations } = useLiveQuery((q) => q.from({ c: congregationCollection }));

  const { event: circuit_visit_event, is_loading: visit_loading } = useCircuitVisitEvent(week_id);
  const { event: circuit_assembly_event, is_loading: assembly_loading } =
    useCircuitAssemblyEvent(week_id);
  const { event: convention_event, is_loading: convention_loading } = useConventionEvent(week_id);
  const { event: memorial_event, is_loading: memorial_loading } = useMemorialEvent(week_id);

  // A circuit assembly or convention replaces the weekend meeting; a circuit
  // visit only supplies the talk theme, and is ignored when the meeting is
  // replaced (matching the orderly meeting program's event priority).
  const replacement_event = circuit_assembly_event ?? convention_event;
  const meeting_replaced = Boolean(replacement_event);
  const visit_event = meeting_replaced ? undefined : circuit_visit_event;

  const publishers = (allPublishers as Publisher[] | undefined) ?? [];

  const overseer = visit_event?.name
    ? publishers.find((p) => p.id === visit_event.name)
    : undefined;
  const overseer_name = visit_event?.name
    ? (publisherName(overseer) ??
      (!UUID_PATTERN.test(visit_event.name) ? visit_event.name : undefined))
    : undefined;
  const weekend_theme = visit_event?.details?.weekend_theme || undefined;

  // Speaker assignments span congregations (needed to detect outgoing talks);
  // weekend assignments are per-congregation.
  const speaker_assignments = (allSpeakerAssignments as SpeakerAssignment[] | undefined) ?? [];
  const weekend_assignments = (
    (allWeekendAssignments as WeekendAssignment[] | undefined) ?? []
  ).filter((a) => a.congregation_id === congregation_id);

  const program = buildWeekendProgram({
    week_id,
    congregation_id,
    speaker_assignments,
    weekend_assignments,
    outlines: (allOutlines as Outline[] | undefined) ?? [],
    publishers,
    congregations: (allCongregations as Congregation[] | undefined) ?? [],
    weekend_theme,
    overseer_name,
    include_weekend_meeting: can_edit_weekend,
    include_public_talk_assignment: can_edit_public_talk,
  });

  const phone_lookup = usePublisherPhoneLookup();
  const assignment_messages = can_message_assignments
    ? buildWeekendAssignmentMessages({
        program,
        week_id,
        publishers,
        phone_lookup,
        current_publisher_id: publisher?.id,
      })
    : undefined;

  const is_loading =
    allSpeakerAssignments === undefined ||
    allWeekendAssignments === undefined ||
    allOutlines === undefined ||
    allPublishers === undefined ||
    allCongregations === undefined ||
    visit_loading ||
    assembly_loading ||
    convention_loading ||
    memorial_loading;

  return (
    <>
      <WeekNavigation week_id={week_id} />
      {visit_event && <CircuitVisitBanner event={visit_event} overseer_name={overseer_name} />}
      {replacement_event && (
        <WeekendMeetingReplacementBanner
          event={replacement_event}
          title={replacement_event.type === "circuit_assembly" ? "Circuit Assembly" : "Convention"}
        />
      )}
      <MemorialBanner event={memorial_event} />

      {is_loading ? (
        <MeetingProgramLoading />
      ) : meeting_replaced ? null : (
        <>
          {program.sections.map((section) => (
            <div key={section.id}>
              {section.title && <SectionHeader title={section.title} color={section.color} />}
              {section.blocks.map((block, blockIndex) => (
                <div key={block.label ?? blockIndex}>
                  {block.label && <BlockLabel label={block.label} />}
                  <IonList inset lines="none" style={{ marginTop: 4 }}>
                    {block.items.map((item, itemIndex) => {
                      const message = assignment_messages?.get(item.id);
                      return (
                        <MeetingItemRow
                          key={item.id}
                          item={item}
                          color={section.color}
                          is_last={itemIndex === block.items.length - 1}
                          href={weekendAssignmentHref(
                            item,
                            week_id,
                            can_edit_weekend,
                            can_edit_public_talk,
                            can_edit_outgoing,
                          )}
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
              ))}
            </div>
          ))}
          {!program.has_meeting_data && (
            <div style={{ padding: "40px 24px", textAlign: "center" }}>
              <IonText color="medium">
                <p>No meeting information for this week yet.</p>
              </IonText>
            </div>
          )}
          {can_edit_outgoing && (
            <>
              {!program.sections.some((section) => section.id === "outgoing") && (
                <SectionHeader title="Outgoing Speakers" color="medium" />
              )}
              <IonList inset lines="none" style={{ marginTop: 4 }}>
                <IonItem
                  button
                  detail={false}
                  lines="none"
                  routerLink={`/schedules/weekend-meeting/${week_id}/add-outgoing-speaker`}
                >
                  <IonIcon icon={addOutline} slot="start" color="primary" />
                  <IonLabel color="primary">Add Outgoing Speaker Assignment</IonLabel>
                </IonItem>
              </IonList>
            </>
          )}
        </>
      )}
    </>
  );
}
