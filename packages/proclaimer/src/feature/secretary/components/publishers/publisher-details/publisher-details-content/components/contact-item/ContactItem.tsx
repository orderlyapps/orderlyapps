import { IonButton, IonIcon, IonItem, IonLabel } from "@ionic/react";
import { createOutline } from "ionicons/icons";

export interface ContactAction {
  text: string;
  icon: string;
  handler: () => void;
}

export function ContactItem({
  label,
  value,
  actions,
  on_edit,
}: {
  label: string;
  value: string;
  actions: ContactAction[];
  on_edit?: () => void;
}) {
  // With existing action icons the edit pencil sits next to them; a detail
  // with no actions gets it at the end of the item instead of a row below.
  const buttons: ContactAction[] =
    on_edit && actions.length > 0
      ? [...actions, { text: "Edit", icon: createOutline, handler: on_edit }]
      : actions;
  return (
    <IonItem lines="inset">
      <IonLabel className="ion-text-wrap">
        <p>{label}</p>
        <h3>{value}</h3>
        {buttons.length > 0 && (
          <div
            style={{
              display: "flex",
              justifyContent: "flex-end",
              gap: 16,
              marginTop: 4,
              marginRight: -12,
            }}
          >
            {buttons.map((action) => (
              <IonButton
                key={action.text}
                fill="clear"
                size="small"
                aria-label={action.text}
                onClick={action.handler}
              >
                <IonIcon slot="icon-only" icon={action.icon} />
              </IonButton>
            ))}
          </div>
        )}
      </IonLabel>
      {on_edit && actions.length === 0 && (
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
