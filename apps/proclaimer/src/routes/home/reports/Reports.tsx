import {
  IonPage,
  IonHeader,
  IonContent,
  IonToolbar,
  IonTitle,
  IonButtons,
  IonBackButton,
} from "@ionic/react";
import { DownloadReportFormButton, CurrentReportsList } from "@amodeo/proclaimer/feature/reports";

function ReportsPage() {
  return (
    <IonPage>
      <IonHeader>
        <IonToolbar>
          <IonButtons slot="start">
            <IonBackButton defaultHref="/home" />
          </IonButtons>
          <IonTitle>Reports</IonTitle>
          <IonButtons slot="end">
            <DownloadReportFormButton />
          </IonButtons>
        </IonToolbar>
      </IonHeader>
      <IonContent fullscreen>
        <IonHeader collapse="condense">
          <IonToolbar>
            <IonTitle size="large">Reports</IonTitle>
          </IonToolbar>
        </IonHeader>
        <CurrentReportsList />
        <div style={{ paddingBottom: 48 }} />
      </IonContent>
    </IonPage>
  );
}

export default ReportsPage;
