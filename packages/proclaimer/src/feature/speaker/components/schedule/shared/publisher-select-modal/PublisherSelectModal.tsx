import { useRef, useState } from "react";
import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonTitle,
  IonToolbar,
  useIonAlert,
} from "@ionic/react";
import { addOutline, pencilOutline } from "ionicons/icons";
import { ResponsiveModal } from "@amodeo/proclaimer/ui/components/display/responsive-modal/ResponsiveModal";
import { CloseIconButton } from "@amodeo/proclaimer/ui/components/inputs/button/icon/close/CloseIconButton";
import { getPublisherDisplayName, type Publisher } from "@amodeo/proclaimer/feature/publisher";
import { PublisherSelect } from "../publisher-select/PublisherSelect.tsx";

interface PublisherSelectModalProps {
  publishers: Publisher[];
  selected_id?: string;
  label: string;
  disabled?: boolean;
  is_open: boolean;
  on_open_change: (open: boolean) => void;
  on_select: (publisher_id: string) => void;
  /** When set, an "Add Speaker" row prompts for a name and delegates creation. */
  on_add_speaker?: (first_name: string, last_name: string) => Promise<void>;
  /** The signed-in user's congregation; selections from other congregations get a rename button. */
  own_congregation_id?: string | null;
  /** When set, a rename button appears next to non-local selections. */
  on_update_speaker_name?: (
    publisher_id: string,
    first_name: string,
    last_name: string,
  ) => Promise<void>;
}

export function PublisherSelectModal({
  publishers,
  selected_id,
  label,
  disabled = false,
  is_open,
  on_open_change,
  on_select,
  on_add_speaker,
  own_congregation_id,
  on_update_speaker_name,
}: PublisherSelectModalProps) {
  const [adding, set_adding] = useState(false);
  const [presentAlert] = useIonAlert();
  // Guards against a second alert flow starting while one is open — the
  // controller silently drops presents when an overlay is already up, which
  // would leave the awaited dismiss promise pending forever.
  const alert_in_flight = useRef(false);

  const selected = publishers.find((publisher) => publisher.id === selected_id);
  const selected_name = selected ? getPublisherDisplayName(selected) : undefined;

  function handle_dismiss() {
    on_open_change(false);
  }

  function handle_select(publisher_id: string) {
    on_select(publisher_id);
    handle_dismiss();
  }

  function submit_new_speaker(first_name: string, last_name: string) {
    set_adding(true);
    void on_add_speaker?.(first_name, last_name)
      .then(() => {
        handle_dismiss();
      })
      .catch(() => {
        void presentAlert({
          header: "Couldn't add speaker",
          message: "Please try again.",
        });
      })
      .finally(() => {
        set_adding(false);
      });
  }

  const can_rename_speaker =
    !!selected?.id &&
    !!on_update_speaker_name &&
    !disabled &&
    !!own_congregation_id &&
    !!selected.congregation_id &&
    selected.congregation_id !== own_congregation_id;

  function present_alert_for_result(options: Parameters<typeof presentAlert>[0]) {
    return new Promise<{ data?: Record<string, unknown>; role?: string }>((resolve) => {
      void presentAlert({
        ...options,
        onDidDismiss: (event) => {
          const detail = event.detail as { data?: Record<string, unknown>; role?: string };
          resolve({ data: detail?.data, role: detail?.role });
        },
      });
    });
  }

  async function handle_rename_click() {
    if (!selected?.id || !on_update_speaker_name || alert_in_flight.current) return;
    alert_in_flight.current = true;
    try {
      const result = await present_alert_for_result({
        header: "Rename Speaker",
        inputs: [
          {
            name: "first_name",
            type: "text",
            placeholder: "First name",
            value: selected.first_name,
          },
          {
            name: "last_name",
            type: "text",
            placeholder: "Last name",
            value: selected.last_name,
          },
        ],
        buttons: [
          { text: "Cancel", role: "cancel" },
          {
            text: "Save",
            handler: (data) => {
              const firstName = (data?.first_name ?? "").trim();
              const lastName = (data?.last_name ?? "").trim();
              return firstName && lastName ? undefined : false;
            },
          },
        ],
      });
      const values = (result.data?.values ?? result.data ?? {}) as Record<string, string>;
      const first_name = (values.first_name ?? "").trim();
      const last_name = (values.last_name ?? "").trim();
      if (result.role === "cancel" || !first_name || !last_name) return;
      try {
        await on_update_speaker_name(selected.id, first_name, last_name);
      } catch {
        void presentAlert({
          header: "Couldn't rename speaker",
          message: "Please try again.",
        });
      }
    } finally {
      alert_in_flight.current = false;
    }
  }

  async function handle_add_click() {
    if (!on_add_speaker || alert_in_flight.current) return;
    alert_in_flight.current = true;
    try {
      const name_result = await present_alert_for_result({
        header: "Add Speaker",
        inputs: [
          { name: "first_name", type: "text", placeholder: "First name" },
          { name: "last_name", type: "text", placeholder: "Last name" },
        ],
        buttons: [
          { text: "Cancel", role: "cancel" },
          {
            text: "Add",
            handler: (data) => {
              const firstName = (data?.first_name ?? "").trim();
              const lastName = (data?.last_name ?? "").trim();
              return firstName && lastName ? undefined : false;
            },
          },
        ],
      });
      const name_values = (name_result.data?.values ?? name_result.data ?? {}) as Record<
        string,
        string
      >;
      const first_name = (name_values.first_name ?? "").trim();
      const last_name = (name_values.last_name ?? "").trim();
      if (name_result.role === "cancel" || !first_name || !last_name) return;
      submit_new_speaker(first_name, last_name);
    } finally {
      alert_in_flight.current = false;
    }
  }

  return (
    <>
      <IonItem
        button
        detail={false}
        disabled={disabled}
        onClick={() => {
          on_open_change(true);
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
            color: selected_name ? "var(--ion-text-color)" : "var(--ion-color-medium)",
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
            {selected_name ?? "Select…"}
          </span>
          {can_rename_speaker ? (
            <IonButton
              size="small"
              fill="clear"
              aria-label="Rename speaker"
              onClick={(event) => {
                event.stopPropagation();
                void handle_rename_click();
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
        </IonHeader>
        <IonContent>
          <IonList inset>
            {on_add_speaker ? (
              <IonItem
                button
                detail={false}
                disabled={adding}
                onClick={() => void handle_add_click()}
              >
                <IonIcon icon={addOutline} slot="start" color="primary" />
                <IonLabel color="primary">Add Speaker</IonLabel>
              </IonItem>
            ) : null}
          </IonList>
          <PublisherSelect
            publishers={publishers}
            selected_id={selected_id}
            on_select={handle_select}
          />
        </IonContent>
      </ResponsiveModal>
    </>
  );
}
