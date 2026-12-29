import { IonText } from "@ionic/react";
import { eq, useLiveQuery } from "@tanstack/react-db";
import { useStoredCongregation } from "@amodeo/proclaimer/feature/congregation";
import { useStoredPublisher } from "@amodeo/proclaimer/feature/publisher";
import { Body } from "@amodeo/proclaimer/ui/components/display/text/body/Body";
import { eventCollection } from "../../collections/event.ts";
import { groupUpcomingEvents, isEventVisibleToPublisher } from "../../utils/event-presentation.ts";
import { EventMonthGroup } from "../event-month-group/EventMonthGroup.tsx";

interface EventsListProps {
  edit_href?: (event_id: string) => string;
}

export function EventsList({ edit_href }: EventsListProps) {
  const congregation = useStoredCongregation();
  const congregation_id = congregation?.id;
  const publisher = useStoredPublisher();

  const { data: events } = useLiveQuery(
    (q) =>
      congregation_id
        ? q
            .from({ e: eventCollection })
            .where(({ e }) => eq(e.congregation_id, congregation_id))
            .orderBy(({ e }) => e.start_date)
        : undefined,
    [congregation_id],
  );

  const groups = groupUpcomingEvents(
    (events ?? []).filter((event) => isEventVisibleToPublisher(event, publisher)),
  );

  if (!groups.length) {
    return (
      <div style={{ padding: "40px 24px", textAlign: "center" }}>
        <IonText color="medium">
          <Body>No upcoming events.</Body>
        </IonText>
      </div>
    );
  }

  return (
    <>
      {groups.map((group) => (
        <EventMonthGroup
          key={group.key}
          label={group.label}
          events={group.events}
          edit_href={edit_href}
        />
      ))}
    </>
  );
}
