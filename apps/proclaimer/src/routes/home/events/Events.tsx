import {
  IonPage,
  IonHeader,
  IonContent,
  IonToolbar,
  IonTitle,
  IonBackButton,
  IonButtons,
} from "@ionic/react";
import { useHistory } from "react-router-dom";
import { EventsList, EventsPdfDownloadButton } from "@amodeo/proclaimer/feature/event";
import { usePermissions } from "@amodeo/proclaimer/feature/permission";
import { AddIconButton } from "@amodeo/proclaimer/ui/components/inputs/button/icon/add/AddIconButton";

function HomeEventsPage() {
  const permissions = usePermissions();
  const history = useHistory();

  const can_edit =
    permissions.has_events || permissions.has_congregation_admin || permissions.is_super_admin;

  const edit_href = can_edit ? (event_id: string) => `/home/events/edit/${event_id}` : undefined;

  return (
    <IonPage>
      <IonHeader>
        <IonToolbar>
          <IonButtons slot="start">
            <IonBackButton defaultHref="/home" />
          </IonButtons>
          <IonTitle>Events</IonTitle>
          <IonButtons slot="end">
            <EventsPdfDownloadButton />
            {can_edit && <AddIconButton on_click={() => history.push("/home/events/edit")} />}
          </IonButtons>
        </IonToolbar>
      </IonHeader>
      <IonContent fullscreen>
        <IonHeader collapse="condense">
          <IonToolbar>
            <IonTitle size="large">Events</IonTitle>
          </IonToolbar>
        </IonHeader>
        <EventsList edit_href={edit_href} />
        <div style={{ paddingBottom: 48 }} />
      </IonContent>
    </IonPage>
  );
}

export default HomeEventsPage;
