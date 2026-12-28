import { IonItem, IonLabel, IonList } from "@ionic/react";
import type { IonicColor } from "../../../../../../../ui/types/ionic-color.ts";

const SECTION_COLOR_VARS: Record<string, string> = {
  medium: "var(--ion-color-medium)",
  jw_slate: "var(--ion-color-jw_slate, var(--ion-color-medium))",
  jw_brown: "var(--ion-color-jw_brown, var(--ion-color-medium))",
  jw_red: "var(--ion-color-jw_red, var(--ion-color-medium))",
};

interface AssignmentInfoProps {
  title: string;
  color: IonicColor;
  context: string | undefined;
}

export function AssignmentInfo({ title, color, context }: AssignmentInfoProps) {
  return (
    <IonList inset>
      <IonItem lines="none">
        <IonLabel>
          <div
            style={{
              fontSize: 17,
              fontWeight: 700,
              color: SECTION_COLOR_VARS[color] ?? SECTION_COLOR_VARS.medium,
            }}
          >
            {title}
          </div>
          {context && (
            <div
              style={{
                paddingTop: 3,
                fontSize: 14,
                color: "var(--ion-color-medium)",
                whiteSpace: "normal",
              }}
            >
              {context}
            </div>
          )}
        </IonLabel>
      </IonItem>
    </IonList>
  );
}
