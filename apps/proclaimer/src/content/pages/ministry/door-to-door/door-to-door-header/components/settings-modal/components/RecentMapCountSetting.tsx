import { IonItem, IonList, IonSelect, IonSelectOption } from "@ionic/react";
import { RECENT_MAP_COUNT_CHOICES, useSettings } from "@amodeo/proclaimer/feature/map-editor";

const options = RECENT_MAP_COUNT_CHOICES.map((count) => ({
  label: count === 0 ? "None" : `${count} ${count === 1 ? "map" : "maps"}`,
  value: count,
}));

export function RecentMapCountSetting() {
  const { settings, setSetting } = useSettings();

  return (
    <IonList>
      <IonItem>
        <IonSelect
          label="Recent Maps Shown"
          value={settings.recentMapCount}
          interface="popover"
          onIonChange={(event) => {
            const value = event.detail.value;
            if (typeof value === "number") {
              void setSetting("recentMapCount", value).catch((error: unknown) => {
                console.warn("Failed to save recent map count", error);
              });
            }
          }}
        >
          {options.map((option) => (
            <IonSelectOption key={option.value} value={option.value}>
              {option.label}
            </IonSelectOption>
          ))}
        </IonSelect>
      </IonItem>
    </IonList>
  );
}
