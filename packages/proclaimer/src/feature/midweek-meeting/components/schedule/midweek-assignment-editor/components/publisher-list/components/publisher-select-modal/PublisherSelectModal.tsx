import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonNote,
  IonTitle,
  IonToolbar,
  useIonAlert,
} from "@ionic/react";
import { ResponsiveModal } from "@amodeo/proclaimer/ui/components/display/responsive-modal/ResponsiveModal";
import { CloseIconButton } from "@amodeo/proclaimer/ui/components/inputs/button/icon/close/CloseIconButton";
import { getPublisherDisplayName } from "@amodeo/proclaimer/feature/publisher";
import type { Publisher } from "@amodeo/proclaimer/feature/publisher";
import type { MidweekMeetingAssignment } from "../../../../../../../schemas/midweek-meeting-assignment.ts";
import { useMidweekMeetingParticipantPublishers } from "../../../../../../../hooks/use-midweek-meeting-participant-publishers.ts";
import { midweekMeetingParticipationTypeLabels } from "../../../../../../../utils/midweek-meeting-participation-type-labels.ts";
import type { ParticipationType } from "../../../midweek-publisher-selector/utils/participation-type-map.ts";
import { AssignmentHistory } from "./components/assignment-history/AssignmentHistory.tsx";
import { Space } from "../../../../../../../../../ui/components/layout/space/Space.tsx";

interface PublisherSelectModalProps {
  is_open: boolean;
  publisher: Publisher | undefined;
  on_dismiss: () => void;
  on_confirm: () => void;
  week_id: string;
  all_assignments: MidweekMeetingAssignment[];
  publishers: Publisher[];
  participation_type: ParticipationType;
}

export function PublisherSelectModal({
  is_open,
  publisher,
  on_dismiss,
  on_confirm,
  week_id,
  all_assignments,
  publishers,
  participation_type,
}: PublisherSelectModalProps) {
  const { participantPublishers, removeParticipant } =
    useMidweekMeetingParticipantPublishers(participation_type);
  const [present_alert] = useIonAlert();

  const publisher_name = publisher ? getPublisherDisplayName(publisher, "first_last") : undefined;
  const role_label = midweekMeetingParticipationTypeLabels[participation_type];

  const is_participant =
    !!publisher?.id && participantPublishers.some((p) => p.participant_id === publisher.id);

  function handleConfirm() {
    on_confirm();
    on_dismiss();
  }

  function handleRemove() {
    if (!publisher?.id) return;
    const publisher_id = publisher.id;
    void present_alert({
      header: "Remove Participation",
      message: `Remove ${publisher_name ?? "this publisher"} as a ${role_label} participant?`,
      buttons: [
        { text: "Cancel", role: "cancel" },
        {
          text: "Remove",
          role: "destructive",
          handler: () => {
            removeParticipant(publisher_id);
            on_dismiss();
          },
        },
      ],
    });
  }

  return (
    <ResponsiveModal isOpen={is_open} onDidDismiss={on_dismiss}>
      <IonHeader>
        <IonToolbar>
          <IonTitle>{publisher_name ?? "Confirm Assignment"}</IonTitle>
          <IonButtons slot="end">
            <CloseIconButton on_click={on_dismiss} skip_confirmation />
          </IonButtons>
        </IonToolbar>
      </IonHeader>
      <IonContent>
        {publisher?.id && (
          <AssignmentHistory
            publisher_id={publisher.id}
            week_id={week_id}
            all_assignments={all_assignments}
            publishers={publishers}
          />
        )}
        <div className="ion-padding">
          {publisher_name && (
            <div className="ion-text-center ion-padding-bottom">
              <IonNote>
                Assign {publisher_name} to {role_label}?
              </IonNote>
            </div>
          )}
          <IonButton expand="block" onClick={handleConfirm}>
            Assign to Schedule
          </IonButton>
          <Space />
          {is_participant && (
            <IonButton expand="block" fill="clear" color="danger" onClick={handleRemove}>
              Remove {role_label} Participation
            </IonButton>
          )}
        </div>
      </IonContent>
    </ResponsiveModal>
  );
}
