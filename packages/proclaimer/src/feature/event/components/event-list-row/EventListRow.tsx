import { IonItem, IonLabel } from "@ionic/react";
import { useStoredPublisher } from "@amodeo/proclaimer/feature/publisher";
import type { EventRow } from "../../schemas/event.ts";
import { eventDateMeta, eventSubtitle, eventTitle } from "../../utils/event-presentation.ts";

interface EventListRowProps {
  event: EventRow;
  edit_href?: string;
  is_last?: boolean;
}

export function EventListRow({ event, edit_href, is_last = false }: EventListRowProps) {
  const publisher = useStoredPublisher();

  if (event.type === "pioneer_meeting") {
    if (publisher?.standing !== "elder" && publisher?.type !== "regular_pioneer") return null;
  }
  if (event.type === "kingdom_ministry_school") {
    if (publisher?.standing !== "elder" && publisher?.standing !== "ministerial_servant")
      return null;
  }

  const detail = [eventSubtitle(event), event.description.trim(), event.address.trim()]
    .filter((part): part is string => Boolean(part))
    .filter((part, index, all) => all.indexOf(part) === index)
    .join(" · ");

  return (
    <IonItem
      lines={is_last ? "none" : "inset"}
      routerLink={edit_href}
      style={{ "--min-height": "52px" }}
    >
      <IonLabel style={{ marginBlock: 8 }}>
        <p style={{ color: "var(--ion-text-color)", fontWeight: 600 }}>{eventDateMeta(event)}</p>
        <div style={{ paddingTop: 2, fontSize: 15 }}>{eventTitle(event)}</div>
        {detail && (
          <div
            style={{
              paddingTop: 2,
              fontSize: 13,
              color: "var(--ion-color-medium)",
              whiteSpace: "normal",
            }}
          >
            {detail}
          </div>
        )}
      </IonLabel>
    </IonItem>
  );
}
