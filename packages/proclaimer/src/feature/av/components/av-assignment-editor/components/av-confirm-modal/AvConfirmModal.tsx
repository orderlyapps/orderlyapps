import { useIonAlert } from "@ionic/react";
import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonNote,
  IonTitle,
  IonToolbar,
} from "@ionic/react";
import { ResponsiveModal } from "@amodeo/proclaimer/ui/components/display/responsive-modal/ResponsiveModal";
import { CloseIconButton } from "@amodeo/proclaimer/ui/components/inputs/button/icon/close/CloseIconButton";
import type { Publisher } from "@amodeo/proclaimer/feature/publisher";
import { getPublisherDisplayName } from "@amodeo/proclaimer/feature/publisher";
import type { AvAssignment } from "../../../../schemas/av-assignment.ts";
import type { AvParticipation } from "../../../../schemas/av-participation.ts";
import type {
  MidweekStatAssignment,
  WeekendAssignment,
  WeekendStatMeeting,
} from "@amodeo/proclaimer/feature/weekend";
import type { SpeakerAssignment } from "@amodeo/proclaimer/feature/speaker";
import type { AvParticipationType } from "../../../../utils/av-participation-type-labels.ts";
import { avParticipationTypeLabels } from "../../../../utils/av-participation-type-labels.ts";
import { avParticipationTypesByPublisher } from "../../../../utils/av-assignments.ts";
import { WeekendAssignmentHistory } from "@amodeo/proclaimer/feature/weekend";

interface AvConfirmModalProps {
  is_open: boolean;
  publisher: Publisher | undefined;
  assignment_label: string;
  participation_type: AvParticipationType;
  participations: AvParticipation[];
  week_id: string;
  av_assignments: AvAssignment[];
  weekend_assignments: WeekendAssignment[];
  speaker_assignments: SpeakerAssignment[];
  meeting: WeekendStatMeeting;
  midweek_assignments: MidweekStatAssignment[];
  on_dismiss: () => void;
  on_confirm: () => void;
  on_remove_participant: (publisher_id: string) => void;
}

export function AvConfirmModal({
  is_open,
  publisher,
  assignment_label,
  participation_type,
  participations,
  week_id,
  av_assignments,
  weekend_assignments,
  speaker_assignments,
  meeting,
  midweek_assignments,
  on_dismiss,
  on_confirm,
  on_remove_participant,
}: AvConfirmModalProps) {
  const [present_alert] = useIonAlert();

  const publisher_name = publisher ? getPublisherDisplayName(publisher, "first_last") : undefined;
  const participation_types = avParticipationTypesByPublisher(participations);
  const is_participant =
    !!publisher?.id && (participation_types.get(publisher.id)?.has(participation_type) ?? false);
  const role_label = avParticipationTypeLabels[participation_type];

  function handleConfirm() {
    on_confirm();
    on_dismiss();
  }

  function handleRemove() {
    if (!publisher?.id) {
      return;
    }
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
            on_remove_participant(publisher_id);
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
          <WeekendAssignmentHistory
            publisher_id={publisher.id}
            week_id={week_id}
            meeting={meeting}
            weekend_assignments={weekend_assignments}
            speaker_assignments={speaker_assignments}
            av_assignments={av_assignments}
            midweek_assignments={midweek_assignments}
          />
        )}
        <div className="ion-padding">
          {publisher_name && (
            <div className="ion-text-center ion-padding-bottom">
              <IonNote>
                Assign {publisher_name} to {assignment_label}?
              </IonNote>
            </div>
          )}
          <IonButton expand="block" onClick={handleConfirm}>
            Assign to Schedule
          </IonButton>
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
