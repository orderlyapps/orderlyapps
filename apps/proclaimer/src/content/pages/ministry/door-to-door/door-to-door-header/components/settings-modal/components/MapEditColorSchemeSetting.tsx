import { IonItem, IonList, IonSelect, IonSelectOption } from "@ionic/react";
import {
  MAP_EDIT_COLOR_SCHEMES,
  useSettings,
  type MapEditColorScheme,
} from "@amodeo/proclaimer/feature/map-editor";

const options: { label: string; value: MapEditColorScheme }[] = [
  { label: "Single Color", value: "standard" },
  { label: "Multicolored", value: "multicolored" },
];

export function MapEditColorSchemeSetting() {
  const { settings, setSetting } = useSettings();

  return (
    <IonList>
      <IonItem>
        <IonSelect
          label="Edit Mode Map Colors"
          value={settings.mapEditColorScheme}
          interface="popover"
          onIonChange={(event) => {
            const value = event.detail.value;
            if (MAP_EDIT_COLOR_SCHEMES.includes(value)) {
              void setSetting("mapEditColorScheme", value).catch((error: unknown) => {
                console.warn("Failed to save map edit color scheme", error);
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
