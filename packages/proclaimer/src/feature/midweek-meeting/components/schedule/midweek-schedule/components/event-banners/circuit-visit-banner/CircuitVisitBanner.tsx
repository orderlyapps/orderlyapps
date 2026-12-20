import { IonIcon, IonItem, IonLabel, IonList } from "@ionic/react";
import { calendarOutline } from "ionicons/icons";
import type { EventRow } from "@amodeo/proclaimer/feature/event";

interface CircuitVisitBannerProps {
  event: EventRow | undefined;
  overseer_name?: string;
}

export function CircuitVisitBanner({ event, overseer_name }: CircuitVisitBannerProps) {
  if (!event) return null;

  return (
    <IonList inset>
      <IonItem lines="none" color="primary">
        <IonIcon icon={calendarOutline} slot="start" />
        <IonLabel className="ion-text-center">
          Circuit Overseer Visit{overseer_name ? ` — ${overseer_name}` : ""}
        </IonLabel>
      </IonItem>
    </IonList>
  );
}
