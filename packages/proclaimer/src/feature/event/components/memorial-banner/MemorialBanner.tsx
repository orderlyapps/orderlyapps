import { IonIcon, IonItem, IonLabel, IonList } from "@ionic/react";
import { calendarOutline } from "ionicons/icons";
import type { EventRow } from "../../schemas/event.ts";
import { getTheocraticWeekLabel } from "@amodeo/proclaimer/util/date/getTheocraticWeekLabel";

interface MemorialBannerProps {
  event: EventRow | undefined;
}

export function MemorialBanner({ event }: MemorialBannerProps) {
  if (!event) return null;

  const name = event.name.trim();
  const date_label = getTheocraticWeekLabel(event.start_date, {
    format: "event-date",
    end_date: event.end_date,
  });
  const time = event.start_time?.trim();
  const address = event.address.trim();

  return (
    <IonList inset>
      <IonItem lines="none">
        <IonIcon icon={calendarOutline} slot="start" />
        <IonLabel className="ion-text-center">
          Memorial{name ? ` — ${name}` : ""}
          <div style={{ fontSize: 13, color: "var(--ion-color-medium)" }}>
            {date_label}
            {time ? ` at ${time}` : ""}
            {address ? ` · ${address}` : ""}
          </div>
        </IonLabel>
      </IonItem>
    </IonList>
  );
}
