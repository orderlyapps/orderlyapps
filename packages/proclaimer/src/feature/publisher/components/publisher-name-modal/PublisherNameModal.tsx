import { useEffect, useRef, useState } from "react";

import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonInput,
  IonItem,
  IonLabel,
  IonList,
  IonListHeader,
  IonModal,
  IonNote,
  IonTitle,
  IonToolbar,
} from "@ionic/react";

import type { Publisher } from "../../schemas/publisher.ts";
import { getPublisherDisplayName } from "../../utils/publisher-name.ts";

export interface PublisherNameInput {
  first_name: string;
  middle_name: string;
  last_name: string;
  display_name: string;
}

interface PublisherNameModalProps {
  is_open: boolean;
  /** The publisher whose name is being edited, or null while none is loaded. */
  publisher: Publisher | null;
  /** Persists the name; the modal stays open and shows the error if it rejects. */
  on_save: (input: PublisherNameInput) => Promise<void> | void;
  on_dismiss: () => void;
}

function draftFromPublisher(publisher: Publisher | null): PublisherNameInput {
  return {
    first_name: publisher?.first_name ?? "",
    middle_name: publisher?.middle_name ?? "",
    last_name: publisher?.last_name ?? "",
    display_name: publisher?.display_name ?? "",
  };
}

function isDraftValid(draft: PublisherNameInput): boolean {
  return draft.first_name.trim().length > 0 && draft.last_name.trim().length > 0;
}

/** Edits the shared name fields (first, middle, last and display name) of a publisher. */
export function PublisherNameModal({
  is_open,
  publisher,
  on_save,
  on_dismiss,
}: PublisherNameModalProps) {
  const [draft, set_draft] = useState<PublisherNameInput>(() => draftFromPublisher(publisher));
  const [saving, set_saving] = useState(false);
  const [save_error, set_save_error] = useState<string | null>(null);

  // Render from the last non-null publisher — `publisher` goes null the moment
  // the parent starts dismissing, which would blank the header mid-animation.
  const last_publisher = useRef<Publisher | null>(null);
  if (publisher) last_publisher.current = publisher;
  const display_publisher = publisher ?? last_publisher.current;

  // Seed the draft only when the modal opens so in-progress edits aren't wiped.
  const was_open = useRef(false);
  useEffect(() => {
    const opened = is_open && !was_open.current;
    was_open.current = is_open;
    if (opened) {
      set_draft(draftFromPublisher(publisher));
      set_saving(false);
      set_save_error(null);
    }
  }, [is_open]);

  const update = (patch: Partial<PublisherNameInput>) =>
    set_draft((current) => ({ ...current, ...patch }));

  const on_ion_input =
    (key: keyof PublisherNameInput) => (event: CustomEvent<{ value?: string | null }>) =>
      update({ [key]: event.detail.value ?? "" });

  async function handle_save() {
    if (!publisher) return;
    set_saving(true);
    set_save_error(null);
    try {
      await on_save({
        first_name: draft.first_name.trim(),
        middle_name: draft.middle_name.trim(),
        last_name: draft.last_name.trim(),
        display_name: draft.display_name.trim(),
      });
      on_dismiss();
    } catch (err) {
      set_save_error(err instanceof Error ? err.message : "Couldn't save the publisher's name.");
      set_saving(false);
    }
  }

  return (
    <IonModal isOpen={is_open} onDidDismiss={on_dismiss}>
      <IonHeader>
        <IonToolbar>
          <IonTitle>Edit Name</IonTitle>
          <IonButtons slot="start">
            <IonButton onClick={on_dismiss} disabled={saving}>
              Cancel
            </IonButton>
          </IonButtons>
          <IonButtons slot="end">
            <IonButton
              onClick={() => void handle_save()}
              disabled={saving || !publisher || !isDraftValid(draft)}
            >
              {saving ? "Saving…" : "Save"}
            </IonButton>
          </IonButtons>
        </IonToolbar>
      </IonHeader>
      <IonContent>
        <IonList>
          {display_publisher && (
            <IonListHeader>
              <IonLabel>
                <IonNote>{getPublisherDisplayName(display_publisher)}</IonNote>
              </IonLabel>
            </IonListHeader>
          )}
          <IonItem>
            <IonInput
              label="First name"
              value={draft.first_name}
              onIonInput={on_ion_input("first_name")}
            />
          </IonItem>
          <IonItem>
            <IonInput
              label="Middle name (optional)"
              value={draft.middle_name}
              onIonInput={on_ion_input("middle_name")}
            />
          </IonItem>
          <IonItem>
            <IonInput
              label="Last name"
              value={draft.last_name}
              onIonInput={on_ion_input("last_name")}
            />
          </IonItem>
          <IonItem>
            <IonInput
              label="Display name (optional)"
              placeholder="Shown instead of first name"
              value={draft.display_name}
              onIonInput={on_ion_input("display_name")}
            />
          </IonItem>
          {save_error != null && (
            <IonItem lines="none">
              <IonNote color="danger">{save_error}</IonNote>
            </IonItem>
          )}
        </IonList>
      </IonContent>
    </IonModal>
  );
}
