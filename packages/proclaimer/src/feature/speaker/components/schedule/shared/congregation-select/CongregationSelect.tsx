import { useState } from "react";
import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonSearchbar,
  IonTitle,
  IonToolbar,
  useIonAlert,
} from "@ionic/react";
import { addOutline, checkmark, pencilOutline } from "ionicons/icons";
import { ResponsiveModal } from "@amodeo/proclaimer/ui/components/display/responsive-modal/ResponsiveModal";
import { CloseIconButton } from "@amodeo/proclaimer/ui/components/inputs/button/icon/close/CloseIconButton";
import { congregationCollection } from "@amodeo/proclaimer/feature/congregation";
import type { Congregation } from "@amodeo/proclaimer/feature/congregation";

interface CongregationSelectProps {
  congregations: Congregation[];
  selected_id?: string;
  /** Congregation pinned to the top of the list, e.g. the signed-in user's own. */
  pinned_id?: string;
  /** When set, an "Add Congregation" row creates a placeholder owned by this congregation. */
  owner_id?: string;
  label: string;
  disabled?: boolean;
  on_select: (congregation_id: string) => void;
  /** When set, a rename button appears next to placeholder congregations owned by `owner_id`. */
  on_rename_congregation?: (congregation_id: string, name: string) => Promise<void>;
}

export function CongregationSelect({
  congregations,
  selected_id,
  pinned_id,
  owner_id,
  label,
  disabled = false,
  on_select,
  on_rename_congregation,
}: CongregationSelectProps) {
  const [is_open, set_is_open] = useState(false);
  const [query, set_query] = useState("");
  const [adding, set_adding] = useState(false);
  const [presentAlert] = useIonAlert();

  const selected = congregations.find((congregation) => congregation.id === selected_id);
  const normalized_query = query.trim().toLowerCase();
  const filtered = normalized_query
    ? congregations.filter((congregation) =>
        congregation.name.toLowerCase().includes(normalized_query),
      )
    : congregations;
  const ordered = pinned_id
    ? [...filtered].sort((a, b) => Number(b.id === pinned_id) - Number(a.id === pinned_id))
    : filtered;

  function handle_dismiss() {
    set_query("");
    set_is_open(false);
  }

  function handle_select(congregation_id: string) {
    on_select(congregation_id);
    handle_dismiss();
  }

  async function add_congregation(name: string) {
    if (adding || !owner_id) return;
    set_adding(true);
    const id = crypto.randomUUID();
    try {
      const tx = congregationCollection.insert({
        id,
        name,
        congregation_id: owner_id,
      });
      await tx.isPersisted.promise;
      on_select(id);
      handle_dismiss();
    } catch {
      void presentAlert({
        header: "Couldn't add congregation",
        message: "Please try again.",
      });
    } finally {
      set_adding(false);
    }
  }

  const can_rename_congregation =
    !!selected?.id &&
    !!on_rename_congregation &&
    !disabled &&
    !!owner_id &&
    selected.congregation_id === owner_id;

  function handle_rename_click() {
    if (!selected?.id || !on_rename_congregation) return;
    const congregation_id = selected.id;
    const current_name = selected.name;
    void presentAlert({
      header: "Rename Congregation",
      inputs: [
        {
          name: "name",
          type: "text",
          placeholder: "Congregation name",
          value: current_name,
        },
      ],
      buttons: [
        { text: "Cancel", role: "cancel" },
        {
          text: "Save",
          handler: (data) => {
            const name = (data?.name ?? "").trim();
            if (!name || name === current_name) return false;
            void on_rename_congregation(congregation_id, name).catch(() => {
              void presentAlert({
                header: "Couldn't rename congregation",
                message: "Please try again.",
              });
            });
          },
        },
      ],
    });
  }

  function handle_add_click() {
    void presentAlert({
      header: "Add Congregation",
      inputs: [{ name: "name", type: "text", placeholder: "Congregation name" }],
      buttons: [
        { text: "Cancel", role: "cancel" },
        {
          text: "Add",
          handler: (data) => {
            const name = (data?.name ?? "").trim();
            if (!name || !owner_id) return false;
            void add_congregation(name);
          },
        },
      ],
    });
  }

  return (
    <>
      <IonItem
        button
        detail={false}
        disabled={disabled}
        onClick={() => {
          set_is_open(true);
        }}
      >
        <IonLabel>{label}</IonLabel>
        <div
          slot="end"
          style={{
            display: "flex",
            alignItems: "center",
            gap: 4,
            fontSize: 14,
            color: selected ? "var(--ion-text-color)" : "var(--ion-color-medium)",
            textAlign: "right",
            maxWidth: "60%",
          }}
        >
          <span
            style={{
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {selected?.name ?? "Select…"}
          </span>
          {can_rename_congregation ? (
            <IonButton
              size="small"
              fill="clear"
              aria-label="Rename congregation"
              onClick={(event) => {
                event.stopPropagation();
                handle_rename_click();
              }}
            >
              <IonIcon icon={pencilOutline} slot="icon-only" />
            </IonButton>
          ) : null}
        </div>
      </IonItem>
      <ResponsiveModal isOpen={is_open} onDidDismiss={handle_dismiss}>
        <IonHeader>
          <IonToolbar>
            <IonTitle>{label}</IonTitle>
            <IonButtons slot="end">
              <CloseIconButton on_click={handle_dismiss} skip_confirmation />
            </IonButtons>
          </IonToolbar>
          <IonToolbar>
            <IonSearchbar
              value={query}
              onIonInput={(event) => set_query(event.detail.value ?? "")}
              debounce={100}
              placeholder="Search congregations"
            />
          </IonToolbar>
        </IonHeader>
        <IonContent>
          <IonList>
            {owner_id ? (
              <IonItem button detail={false} disabled={adding} onClick={handle_add_click}>
                <IonIcon icon={addOutline} slot="start" color="primary" />
                <IonLabel color="primary">Add Congregation</IonLabel>
              </IonItem>
            ) : null}
            {ordered.length === 0 ? (
              <IonItem lines="none">
                <IonLabel>No congregations found</IonLabel>
              </IonItem>
            ) : (
              ordered.map((congregation) => {
                const id = congregation.id;
                if (!id) return null;
                return (
                  <IonItem key={id} button detail={false} onClick={() => handle_select(id)}>
                    <IonLabel>{congregation.name}</IonLabel>
                    {id === selected_id ? (
                      <IonIcon icon={checkmark} slot="end" color="primary" />
                    ) : null}
                  </IonItem>
                );
              })
            )}
          </IonList>
        </IonContent>
      </ResponsiveModal>
    </>
  );
}
