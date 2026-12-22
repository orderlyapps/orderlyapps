import { IonButton, IonIcon, IonItem, IonLabel } from "@ionic/react";
import { createOutline } from "ionicons/icons";

export function DetailItem({
  label,
  value,
  on_edit,
}: {
  label: string;
  value: string;
  on_edit?: () => void;
}) {
  return (
    <IonItem lines="inset">
      <IonLabel className="ion-text-wrap">
        <p>{label}</p>
        <h3>{value}</h3>
      </IonLabel>
      {on_edit && (
        <IonButton
          slot="end"
          fill="clear"
          size="small"
          aria-label={`Edit ${label}`}
          onClick={on_edit}
        >
          <IonIcon slot="icon-only" icon={createOutline} />
        </IonButton>
      )}
    </IonItem>
  );
}
