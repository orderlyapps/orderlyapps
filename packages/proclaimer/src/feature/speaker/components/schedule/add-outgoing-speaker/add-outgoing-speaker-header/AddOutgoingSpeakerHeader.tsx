import { IonToolbar, IonTitle, IonButtons, IonBackButton } from "@ionic/react";

interface AddOutgoingSpeakerHeaderProps {
  back_href: string;
  title?: string;
}

export function AddOutgoingSpeakerHeader({
  back_href,
  title = "Add Outgoing Speaker",
}: AddOutgoingSpeakerHeaderProps) {
  return (
    <IonToolbar>
      <IonButtons slot="start">
        <IonBackButton defaultHref={back_href} />
      </IonButtons>
      <IonTitle>{title}</IonTitle>
    </IonToolbar>
  );
}
