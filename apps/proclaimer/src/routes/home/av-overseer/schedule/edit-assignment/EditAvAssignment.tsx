import { IonPage, IonHeader, IonToolbar, IonTitle, IonBackButton, IonButtons } from "@ionic/react";
import { useLocation, useParams } from "react-router-dom";
import { getTheocraticWeekLabel } from "@amodeo/proclaimer/util/date/getTheocraticWeekLabel";
import { AvAssignmentEditor } from "@amodeo/proclaimer/feature/av";

function EditAvAssignmentPage() {
  const { week_id, assignment_id } = useParams<{ week_id: string; assignment_id: string }>();
  const { pathname } = useLocation();
  const back_href = pathname.startsWith("/schedules/weekend-meeting")
    ? `/schedules/weekend-meeting/${week_id}`
    : pathname.startsWith("/schedules/midweek-meeting")
      ? `/schedules/midweek-meeting/${week_id}`
      : `/home/av-overseer/schedule/${week_id}`;

  return (
    <IonPage>
      <IonHeader>
        <IonToolbar>
          <IonButtons slot="start">
            <IonBackButton defaultHref={back_href} />
          </IonButtons>
          <IonTitle>{getTheocraticWeekLabel(week_id)}</IonTitle>
        </IonToolbar>
      </IonHeader>
      <AvAssignmentEditor week_id={week_id} assignment_id={assignment_id} />
    </IonPage>
  );
}

export default EditAvAssignmentPage;
