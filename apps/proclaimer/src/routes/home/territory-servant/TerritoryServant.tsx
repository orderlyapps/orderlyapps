import {
  IonPage,
  IonHeader,
  IonContent,
  IonToolbar,
  IonTitle,
  IonButtons,
  IonBackButton,
  IonList,
} from "@ionic/react";
import { NavItem } from "@amodeo/proclaimer/ui/components/navigation/nav-item/NavItem";

function TerritoryServantPage() {
  return (
    <IonPage>
      <IonHeader>
        <IonToolbar>
          <IonButtons slot="start">
            <IonBackButton />
          </IonButtons>
          <IonTitle>Territory Servant</IonTitle>
        </IonToolbar>
      </IonHeader>
      <IonContent className="ion-padding">
        <IonList>
          <NavItem label="Records" to="/home/service-overseer/map-log" />
          <NavItem label="Tags" to="/home/service-overseer/map-tags" />
          <NavItem label="Do Not Calls" to="/home/service-overseer/do-not-calls" />
          <NavItem label="PDFs" to="/home/service-overseer/pdfs" />
          {/* <NavItem label="Auto Checkout" to="/home/service-overseer/map-checkout" /> */}
        </IonList>
      </IonContent>
    </IonPage>
  );
}

export default TerritoryServantPage;
