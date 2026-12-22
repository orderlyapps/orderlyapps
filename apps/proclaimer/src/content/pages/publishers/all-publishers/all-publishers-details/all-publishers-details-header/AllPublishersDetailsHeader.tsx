import { IonToolbar, IonTitle, IonButtons, IonBackButton, IonButton, IonIcon } from "@ionic/react";
import { useLiveQuery, eq } from "@tanstack/react-db";
import {
  publisherCollection,
  getPublisherDisplayName,
  PublisherNameModal,
} from "@amodeo/proclaimer/feature/publisher";
import { usePermissions } from "@amodeo/proclaimer/feature/permission";
import { createOutline } from "ionicons/icons";
import { useState } from "react";

export function AllPublishersDetailsHeader({ publisher_id }: { publisher_id: string }) {
  const { has_secretary, has_congregation_admin, is_super_admin } = usePermissions();
  const can_edit = has_secretary || has_congregation_admin || is_super_admin;
  const [is_name_modal_open, set_is_name_modal_open] = useState(false);

  const { data } = useLiveQuery((q) =>
    q.from({ p: publisherCollection }).where(({ p }) => eq(p.id, publisher_id)),
  );

  const publisher = data?.[0] ?? null;

  const save_name = (input: {
    first_name: string;
    middle_name: string;
    last_name: string;
    display_name: string;
  }) => {
    publisherCollection.update(publisher_id, (draft) => {
      draft.first_name = input.first_name;
      draft.middle_name = input.middle_name || null;
      draft.last_name = input.last_name;
      draft.display_name = input.display_name || null;
    });
  };

  return (
    <>
      <IonToolbar>
        <IonButtons slot="start">
          <IonBackButton defaultHref="/publishers/all" />
        </IonButtons>
        <IonTitle>{publisher ? getPublisherDisplayName(publisher) : "Publisher"}</IonTitle>
        {can_edit && publisher && (
          <IonButtons slot="end">
            <IonButton aria-label="Edit name" onClick={() => set_is_name_modal_open(true)}>
              <IonIcon slot="icon-only" icon={createOutline} />
            </IonButton>
          </IonButtons>
        )}
      </IonToolbar>
      <PublisherNameModal
        is_open={is_name_modal_open}
        publisher={publisher}
        on_save={save_name}
        on_dismiss={() => set_is_name_modal_open(false)}
      />
    </>
  );
}
