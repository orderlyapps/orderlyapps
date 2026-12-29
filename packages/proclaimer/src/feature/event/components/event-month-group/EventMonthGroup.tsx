import { IonList } from "@ionic/react";
import { MonthHeader } from "@amodeo/proclaimer/ui/components/display/month-header/MonthHeader";
import type { EventRow } from "../../schemas/event.ts";
import { EventListRow } from "../event-list-row/EventListRow.tsx";

interface EventMonthGroupProps {
  label: string;
  events: EventRow[];
  edit_href?: (event_id: string) => string;
}

export function EventMonthGroup({ label, events, edit_href }: EventMonthGroupProps) {
  return (
    <div>
      <MonthHeader label={label} />
      <IonList style={{ marginTop: 4 }}>
        {events.map((event, index) => (
          <EventListRow
            key={event.id}
            event={event}
            edit_href={edit_href?.(event.id)}
            is_last={index === events.length - 1}
          />
        ))}
      </IonList>
    </div>
  );
}
