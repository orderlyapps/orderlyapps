import { IonPage, IonHeader, IonContent } from "@ionic/react";
import { useLocation, useParams } from "react-router-dom";
import {
  AddOutgoingSpeakerHeader,
  AddOutgoingSpeakerContent,
} from "@amodeo/proclaimer/feature/speaker";

function AddOutgoingSpeakerPage() {
  const { week_id, host_congregation_id } = useParams<{
    week_id: string;
    host_congregation_id?: string;
  }>();
  const { pathname } = useLocation();
  const back_href = pathname.startsWith("/schedules/")
    ? `/schedules/weekend-meeting/${week_id}`
    : `/home/speaker/schedule/${week_id}`;

  return (
    <IonPage>
      <IonHeader>
        <AddOutgoingSpeakerHeader
          back_href={back_href}
          title={host_congregation_id ? "Edit Outgoing Speaker" : "Add Outgoing Speaker"}
        />
      </IonHeader>
      <IonContent className="content-wide">
        <AddOutgoingSpeakerContent week_id={week_id} host_congregation_id={host_congregation_id} />
      </IonContent>
    </IonPage>
  );
}

export default AddOutgoingSpeakerPage;
