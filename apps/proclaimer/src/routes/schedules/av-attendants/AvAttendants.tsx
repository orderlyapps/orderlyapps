import {
  IonPage,
  IonHeader,
  IonContent,
  IonToolbar,
  IonTitle,
  IonButtons,
  IonBackButton,
  IonSpinner,
} from "@ionic/react";
import { Redirect, useRouteMatch } from "react-router-dom";
import { startOfWeek, format } from "date-fns";
import { AvAttendantsDisplay, AvPdfExportButton } from "@amodeo/proclaimer/feature/av";
import { usePermissions } from "@amodeo/proclaimer/feature/permission";

function AvAttendantsPage() {
  const match = useRouteMatch<{ week_id?: string }>();
  const week_id =
    match?.params.week_id ?? format(startOfWeek(new Date(), { weekStartsOn: 1 }), "yyyy-MM-dd");
  const permissions = usePermissions();
  const can_edit_av =
    permissions.has_av_overseer || permissions.has_congregation_admin || permissions.is_super_admin;

  return (
    <IonPage>
      <IonHeader>
        <IonToolbar>
          <IonButtons slot="start">
            <IonBackButton />
          </IonButtons>
          <IonTitle>AV &amp; Attendants</IonTitle>
          <IonButtons slot="end">{can_edit_av && <AvPdfExportButton icon_only />}</IonButtons>
        </IonToolbar>
      </IonHeader>
      <IonContent className="remove-top-padding no-gutter">
        {!permissions.is_loaded ? (
          <div style={{ display: "flex", justifyContent: "center", paddingTop: 64 }}>
            <IonSpinner name="crescent" />
          </div>
        ) : !can_edit_av ? (
          <Redirect to="/schedules" />
        ) : (
          <AvAttendantsDisplay week_id={week_id} />
        )}
      </IonContent>
    </IonPage>
  );
}

export default AvAttendantsPage;
