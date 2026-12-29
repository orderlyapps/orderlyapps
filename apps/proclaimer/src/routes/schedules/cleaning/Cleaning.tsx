import {
  IonPage,
  IonHeader,
  IonContent,
  IonToolbar,
  IonTitle,
  IonButtons,
  IonBackButton,
  IonButton,
} from "@ionic/react";
import { CleaningList } from "@amodeo/proclaimer/feature/cleaning";
import { usePermissions } from "@amodeo/proclaimer/feature/permission";
import { Icon } from "@amodeo/proclaimer/ui/components/icons/Icon";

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
          <IonButtons slot="end">
            {can_export && (
              <IonButton routerLink="/home/elder/cleaning-schedule">
                <Icon slot="icon-only" name="pdf" />
              </IonButton>
            )}
          </IonButtons>
        </IonToolbar>
      </IonHeader>
      <IonContent className="content-wide">
        <CleaningList />
      </IonContent>
    </IonPage>
  );
}

export default CleaningPage;
