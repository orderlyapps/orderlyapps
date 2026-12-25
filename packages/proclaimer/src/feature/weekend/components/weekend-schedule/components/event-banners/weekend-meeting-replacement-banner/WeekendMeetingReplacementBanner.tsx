import { IonIcon, IonItem, IonList } from "@ionic/react";
import { calendarOutline } from "ionicons/icons";
import type { EventRow } from "@amodeo/proclaimer/feature/event";

interface WeekendMeetingReplacementBannerProps {
  event: EventRow | undefined;
  title: string;
}

export function WeekendMeetingReplacementBanner({
  event,
  title,
}: WeekendMeetingReplacementBannerProps) {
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
          <div style={{ fontSize: 17, fontWeight: 700 }}>{title}</div>
          {event.name && (
            <div style={{ fontSize: 14, color: "var(--ion-color-medium)" }}>{event.name}</div>
          )}
          <div style={{ fontSize: 13, color: "var(--ion-color-medium)", paddingTop: 4 }}>
            No weekend meeting this week
          </div>
        </div>
      </IonItem>
    </IonList>
  );
}
