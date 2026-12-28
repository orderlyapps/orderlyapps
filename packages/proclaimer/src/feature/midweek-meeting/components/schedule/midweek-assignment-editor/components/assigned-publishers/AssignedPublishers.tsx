import { IonButton, IonIcon, IonItem, IonLabel, IonList, useIonAlert } from "@ionic/react";
import { trashOutline } from "ionicons/icons";
import { usePermissions } from "@amodeo/proclaimer/feature/permission";
import { getPublisherDisplayName } from "@amodeo/proclaimer/feature/publisher";
import type { Publisher } from "@amodeo/proclaimer/feature/publisher";

interface AssignedPublishersProps {
  assignee: Publisher | undefined;
  assigneeLabel: string;
  onDeleteAssignee: () => void;
  assistantId: string | undefined;
  assistantAssignee: Publisher | undefined;
  onDeleteAssistant: () => void;
}

export function AssignedPublishers({
  assignee,
  assigneeLabel,
  onDeleteAssignee,
  assistantId,
  assistantAssignee,
  onDeleteAssistant,
}: AssignedPublishersProps) {
  const permissions = usePermissions();
  const [present_alert] = useIonAlert();
  const can_edit =
    permissions.has_midweek_meeting_overseer ||
    permissions.has_congregation_admin ||
    permissions.is_super_admin;

  const assistant_label = assistantId === "cbs_reader" ? "Reader" : "Assistant";
  const show_assistant = !!assistantId && !!assistantAssignee;

  if (!assignee && !show_assistant) return null;

  function confirm_remove(label: string, name: string, action: () => void) {
    void present_alert({
      header: "Remove Assignment",
      message: `Remove ${name} as ${label.toLowerCase()}?`,
      buttons: [
        { text: "Cancel", role: "cancel" },
        { text: "Remove", role: "destructive", handler: action },
      ],
    });
  }

  return (
    <IonList inset>
      {assignee && (
        <IonItem lines={show_assistant ? "inset" : "none"}>
          <IonLabel>
            <div style={{ fontSize: 12, color: "var(--ion-color-medium)" }}>{assigneeLabel}</div>
            <div style={{ fontSize: 16 }}>{getPublisherDisplayName(assignee)}</div>
          </IonLabel>
          {can_edit && (
            <IonButton
              fill="clear"
              slot="end"
              aria-label={`Remove ${assigneeLabel}`}
              onClick={() =>
                confirm_remove(assigneeLabel, getPublisherDisplayName(assignee), onDeleteAssignee)
              }
            >
              <IonIcon icon={trashOutline} color="danger" />
            </IonButton>
          )}
        </IonItem>
      )}
      {show_assistant && assistantAssignee && (
        <IonItem lines="none">
          <IonLabel>
            <div style={{ fontSize: 12, color: "var(--ion-color-medium)" }}>{assistant_label}</div>
            <div style={{ fontSize: 16 }}>{getPublisherDisplayName(assistantAssignee)}</div>
          </IonLabel>
          {can_edit && (
            <IonButton
              fill="clear"
              slot="end"
              aria-label={`Remove ${assistant_label}`}
              onClick={() =>
                confirm_remove(
                  assistant_label,
                  getPublisherDisplayName(assistantAssignee),
                  onDeleteAssistant,
                )
              }
            >
              <IonIcon icon={trashOutline} color="danger" />
            </IonButton>
          )}
        </IonItem>
      )}
    </IonList>
  );
}
