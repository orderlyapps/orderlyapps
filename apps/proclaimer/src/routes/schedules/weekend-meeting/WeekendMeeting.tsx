import {
  IonPage,
  IonHeader,
  IonContent,
  IonToolbar,
  IonTitle,
  IonButtons,
  IonBackButton,
} from "@ionic/react";
import { useRouteMatch } from "react-router-dom";
import { startOfWeek, format } from "date-fns";
import { WeekendSchedule } from "@amodeo/proclaimer/feature/weekend";
import { WeekendAssignmentsDisplay, WeekendAttendantsDisplay } from "@amodeo/proclaimer/feature/av";
import { SpeakerSchedulePdfDownloadButton } from "@amodeo/proclaimer/feature/speaker";
import { usePermissions } from "@amodeo/proclaimer/feature/permission";

function WeekendMeetingPage() {
  const match = useRouteMatch<{ week_id?: string }>();
  const week_id =
    match?.params.week_id ?? format(startOfWeek(new Date(), { weekStartsOn: 1 }), "yyyy-MM-dd");

  const permissions = usePermissions();
  const can_download_schedule =
    permissions.has_elder ||
    permissions.has_weekend ||
    permissions.has_speaker ||
    permissions.has_congregation_admin ||
    permissions.is_super_admin;

  return (
    <IonPage>
      <IonHeader>
        <IonToolbar>
          <IonButtons slot="start">
            <IonBackButton />
          </IonButtons>
          <IonTitle>Weekend Meeting</IonTitle>
          <IonButtons slot="end">
            {can_download_schedule && <SpeakerSchedulePdfDownloadButton icon_only />}
          </IonButtons>
        </IonToolbar>
      </IonHeader>
      <IonContent className="remove-top-padding no-gutter">
        <WeekendSchedule week_id={week_id} />
        <WeekendAssignmentsDisplay week_id={week_id} />
        <WeekendAttendantsDisplay week_id={week_id} />
      </IonContent>
    </IonPage>
  );
}

export default WeekendMeetingPage;
