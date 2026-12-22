import { IonPage, IonHeader, IonContent } from "@ionic/react";
import { useParams } from "react-router-dom";
import { AllPublishersDetailsHeader } from "@proclaimer-content/pages/publishers/all-publishers/all-publishers-details/all-publishers-details-header/AllPublishersDetailsHeader";
import { AllPublishersDetailsContent } from "@proclaimer-content/pages/publishers/all-publishers/all-publishers-details/all-publishers-details-content/AllPublishersDetailsContent";

function AllPublishersDetailsPage() {
  const { publisher_id } = useParams<{ publisher_id: string }>();

  return (
    <IonPage>
      <IonHeader>
        <AllPublishersDetailsHeader publisher_id={publisher_id ?? ""} />
      </IonHeader>
      <IonContent className="content-full">
        <AllPublishersDetailsContent
          publisher_id={publisher_id ?? ""}
          reports_path={`/publishers/all/${publisher_id}/reports`}
          assignments_path={`/publishers/all/${publisher_id}/assignments`}
          participation_path={`/publishers/all/${publisher_id}/participation`}
        />
      </IonContent>
    </IonPage>
  );
}

export default AllPublishersDetailsPage;
