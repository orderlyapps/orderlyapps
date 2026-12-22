import { IonPage, IonHeader, IonContent } from "@ionic/react";
import { useParams } from "react-router-dom";
import { PublisherDetailsHeader } from "@amodeo/proclaimer/feature/secretary";
import { PublisherDetailsContent } from "@amodeo/proclaimer/feature/secretary";

function AuxiliaryPioneerDetailsPage() {
  const { publisher_id } = useParams<{ publisher_id: string }>();

  return (
    <IonPage>
      <IonHeader>
        <PublisherDetailsHeader publisher_id={publisher_id ?? ""} />
      </IonHeader>
      <IonContent className="content-full">
        <PublisherDetailsContent
          publisher_id={publisher_id ?? ""}
          reports_path={`/home/secretary/publishers/${publisher_id}/reports`}
          assignments_path={`/home/secretary/publishers/${publisher_id}/assignments`}
          participation_path={`/home/secretary/publishers/${publisher_id}/participation`}
        />
      </IonContent>
    </IonPage>
  );
}

export default AuxiliaryPioneerDetailsPage;
