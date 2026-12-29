import {
  IonPage,
  IonHeader,
  IonContent,
  IonToolbar,
  IonTitle,
  IonButtons,
  IonBackButton,
} from "@ionic/react";
import { CleaningList, CleaningSchedulePdfButton } from "@amodeo/proclaimer/feature/cleaning";
import { usePermissions } from "@amodeo/proclaimer/feature/permission";

function CleaningPage() {
  const permissions = usePermissions();
  const can_export =
    permissions.has_elder || permissions.has_congregation_admin || permissions.is_super_admin;

  return (
    <IonPage>
      <IonHeader>
        <IonToolbar>
          <IonButtons slot="start">
            <IonBackButton />
          </IonButtons>
          <IonTitle>Cleaning</IonTitle>
          <IonButtons slot="end">{can_export && <CleaningSchedulePdfButton />}</IonButtons>
        </IonToolbar>
      </IonHeader>
      <IonContent className="content-wide">
        <CleaningList />
      </IonContent>
    </IonPage>
  );
}

export default CleaningPage;
