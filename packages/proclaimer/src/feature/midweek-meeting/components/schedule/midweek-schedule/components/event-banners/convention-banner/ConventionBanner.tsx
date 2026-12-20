import { IonIcon, IonItem, IonList } from "@ionic/react";
import { calendarOutline } from "ionicons/icons";
import type { EventRow } from "@amodeo/proclaimer/feature/event";

interface ConventionBannerProps {
  event: EventRow | undefined;
}

export function ConventionBanner({ event }: ConventionBannerProps) {
  if (!event) return null;

  return (
    <IonList inset>
      <IonItem lines="none">
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 4,
            width: "100%",
            padding: "18px 8px",
            textAlign: "center",
          }}
        >
          <IonIcon
            icon={calendarOutline}
            style={{ fontSize: 26, color: "var(--ion-color-primary)" }}
          />
          <div style={{ fontSize: 17, fontWeight: 700 }}>Convention</div>
          <div style={{ fontSize: 13, color: "var(--ion-color-medium)", paddingTop: 4 }}>
            No midweek meeting this week
          </div>
        </div>
      </IonItem>
    </IonList>
  );
}
