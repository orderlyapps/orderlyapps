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
import { addOutline, checkmark, trashOutline } from "ionicons/icons";
import { ResponsiveModal } from "@amodeo/proclaimer/ui/components/display/responsive-modal/ResponsiveModal";
import { CloseIconButton } from "@amodeo/proclaimer/ui/components/inputs/button/icon/close/CloseIconButton";
import { outlineCollection } from "../../../../collections/outline.ts";
import { speakerOutlineCollection } from "../../../../collections/speaker-outline.ts";
import { makeCompositeKey } from "@amodeo/proclaimer/database/util/composite-key";
import type { Outline } from "../../../../schemas/outline.ts";
import type { SelectOption } from "../../../../utils/speaker-assignment-options.ts";
import { TalkOutlinePickerModal } from "../talk-outline-picker-modal/TalkOutlinePickerModal.tsx";

/** Links an outline to a speaker by inserting a speaker_outline row. */
async function link_speaker_outline(speaker_id: string, outline_id: string): Promise<void> {
  const tx = speakerOutlineCollection.insert({ speaker_id, outline_id });
  await tx.isPersisted.promise;
}

/** Removes an outline link from a speaker by deleting the speaker_outline row. */
async function unlink_speaker_outline(speaker_id: string, outline_id: string): Promise<void> {
  const tx = speakerOutlineCollection.delete(makeCompositeKey(speaker_id, outline_id));
  await tx.isPersisted.promise;
}

interface OutlineSelectProps {
  /** Outlines already linked to the selected speaker. */
  options: SelectOption[];
  /** Every talk outline, used by the "Add Outline" picker. */
  all_outlines: Outline[];
  /** Speaker the outline belongs to; required for "Add Outline". */
  speaker_id?: string;
  selected_id?: string;
  disabled?: boolean;
  /** Allows adding and editing talk outlines from the picker modal. */
  can_edit_outlines?: boolean;
  on_select: (outline_id: string | undefined) => void;
}

export function OutlineSelect({
  options,
  all_outlines,
  speaker_id,
  selected_id,
  disabled = false,
  can_edit_outlines = false,
  on_select,
}: OutlineSelectProps) {
  const [is_open, set_is_open] = useState(false);
  const [all_open, set_all_open] = useState(false);
  const [reopen_on_dismiss, set_reopen_on_dismiss] = useState(false);
  const [query, set_query] = useState("");
  const [toggling_outline_id, set_toggling_outline_id] = useState<string | null>(null);
  const [deleting_outline_id, set_deleting_outline_id] = useState<string | null>(null);
  const [presentAlert] = useIonAlert();

  const selected_label = selected_id
    ? options.find((option) => option.value === selected_id)?.label
    : undefined;
  const normalized_query = query.trim().toLowerCase();
  const filtered = normalized_query
    ? options.filter((option) => option.label.toLowerCase().includes(normalized_query))
    : options;
  const linked_ids = new Set(options.map((option) => option.value));

  function handle_dismiss() {
    set_query("");
    set_is_open(false);
  }

  function handle_select(outline_id: string | undefined) {
    on_select(outline_id);
    handle_dismiss();
  }

  function handle_add_outline() {
    set_is_open(false);
    set_reopen_on_dismiss(true);
    set_all_open(true);
  }

  async function handle_toggle_link(outline: Outline, linked: boolean) {
    if (!speaker_id || toggling_outline_id) return;
    set_toggling_outline_id(outline.id);
    try {
      if (linked) {
        await link_speaker_outline(speaker_id, outline.id);
      } else {
        await unlink_speaker_outline(speaker_id, outline.id);
        if (selected_id === outline.id) {
          on_select(undefined);
        }
      }
    } catch {
      void presentAlert({
        header: linked ? "Couldn't add outline" : "Couldn't remove outline",
        message: "Please try again.",
      });
    } finally {
      set_toggling_outline_id(null);
    }
  }

  function handle_delete_outline(option: SelectOption) {
    if (!speaker_id || deleting_outline_id) return;
    void presentAlert({
      header: "Remove Outline",
      message: `Remove ${option.label} from this speaker?`,
      buttons: [
        { text: "Cancel", role: "cancel" },
        {
          text: "Remove",
          role: "destructive",
          handler: () => {
            set_deleting_outline_id(option.value);
            void unlink_speaker_outline(speaker_id, option.value)
              .then(() => {
                if (selected_id === option.value) {
                  on_select(undefined);
                }
              })
              .catch(() => {
                void presentAlert({
                  header: "Couldn't remove outline",
                  message: "Please try again.",
                });
              })
              .finally(() => {
                set_deleting_outline_id(null);
              });
          },
        },
      ],
    });
  }

  function handle_all_dismiss() {
    set_all_open(false);
    if (reopen_on_dismiss) {
      set_reopen_on_dismiss(false);
      set_is_open(true);
    }
  }

  function present_outline_alert(present_options: {
    header: string;
    outline_id?: string;
    theme?: string;
    confirm_text: string;
    /** When false only the theme is editable and the id is kept as-is. */
    id_editable?: boolean;
    on_confirm: (outline_id: string, theme: string) => Promise<void>;
  }) {
    const id_editable = present_options.id_editable ?? true;
    void presentAlert({
      header: present_options.header,
      inputs: [
        ...(id_editable
          ? [
              {
                name: "id",
                type: "text" as const,
                placeholder: "Outline number",
                value: present_options.outline_id ?? "",
              },
            ]
          : []),
        {
          name: "theme",
          type: "text",
          placeholder: "Theme",
          value: present_options.theme ?? "",
        },
      ],
      buttons: [
        { text: "Cancel", role: "cancel" },
        {
          text: present_options.confirm_text,
          handler: (data) => {
            const outline_id = id_editable
              ? (data?.values?.id ?? data?.id ?? "").trim()
              : (present_options.outline_id ?? "");
            const theme = (data?.values?.theme ?? data?.theme ?? "").trim();
            if (!outline_id || !theme) return false;
            void present_options.on_confirm(outline_id, theme).catch(() => {
              void presentAlert({
                header: "Couldn't save outline",
                message: "Please try again.",
              });
            });
            return true;
          },
        },
      ],
    });
  }

  function handle_add_new_outline() {
    present_outline_alert({
      header: "Add Outline",
      confirm_text: "Add",
      on_confirm: async (outline_id, theme) => {
        const tx = outlineCollection.insert({ id: outline_id, theme });
        await tx.isPersisted.promise;
      },
    });
  }

  function handle_edit_outline(outline: Outline) {
    present_outline_alert({
      header: "Edit Outline",
      outline_id: outline.id,
      theme: outline.theme,
      confirm_text: "Save",
      // The outline number is the primary key referenced by assignments, so
      // only the theme is editable.
      id_editable: false,
      on_confirm: async (_outline_id, theme) => {
        const tx = outlineCollection.update(outline.id, (draft) => {
          draft.theme = theme;
        });
        await tx.isPersisted.promise;
      },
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
        <IonLabel>Outline</IonLabel>
        <div
          slot="end"
          style={{
            fontSize: 14,
            color: selected_id ? "var(--ion-text-color)" : "var(--ion-color-medium)",
            textAlign: "right",
            maxWidth: "60%",
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          {selected_label ?? "No outline"}
        </div>
      </IonItem>
      <ResponsiveModal isOpen={is_open} onDidDismiss={handle_dismiss}>
        <IonHeader>
          <IonToolbar>
            <IonTitle>Outline</IonTitle>
            <IonButtons slot="end">
              <CloseIconButton on_click={handle_dismiss} skip_confirmation />
            </IonButtons>
          </IonToolbar>
          <IonToolbar>
            <IonSearchbar
              value={query}
              onIonInput={(event) => set_query(event.detail.value ?? "")}
              debounce={100}
              placeholder="Search outlines"
            />
          </IonToolbar>
        </IonHeader>
        <IonContent>
          <IonList>
            {speaker_id ? (
              <IonItem button detail={false} onClick={handle_add_outline}>
                <IonIcon icon={addOutline} slot="start" color="primary" />
                <IonLabel color="primary">Edit Outlines</IonLabel>
              </IonItem>
            ) : null}
            <IonItem button detail={false} onClick={() => handle_select(undefined)}>
              <IonLabel>No outline</IonLabel>
              {!selected_id ? <IonIcon icon={checkmark} slot="end" color="primary" /> : null}
            </IonItem>
            {filtered.map((option) => (
              <IonItem
                key={option.value}
                button
                detail={false}
                onClick={() => handle_select(option.value)}
              >
                <IonLabel>{option.label}</IonLabel>
                {option.value === selected_id ? (
                  <IonIcon icon={checkmark} slot="end" color="primary" />
                ) : null}
                {speaker_id ? (
                  <IonButton
                    slot="end"
                    size="small"
                    fill="clear"
                    color="danger"
                    aria-label={`Remove ${option.label}`}
                    disabled={deleting_outline_id === option.value}
                    onClick={(event) => {
                      event.stopPropagation();
                      handle_delete_outline(option);
                    }}
                  >
                    <IonIcon icon={trashOutline} slot="icon-only" />
                  </IonButton>
                ) : null}
              </IonItem>
            ))}
            {filtered.length === 0 && normalized_query ? (
              <IonItem lines="none">
                <IonLabel>No outlines found</IonLabel>
              </IonItem>
            ) : null}
          </IonList>
        </IonContent>
      </ResponsiveModal>
      <TalkOutlinePickerModal
        is_open={all_open}
        outlines={all_outlines}
        selected_id={selected_id}
        title="Speaker Outlines"
        linked_ids={linked_ids}
        on_toggle_link={handle_toggle_link}
        on_add_outline={can_edit_outlines ? handle_add_new_outline : undefined}
        on_edit_outline={can_edit_outlines ? handle_edit_outline : undefined}
        on_dismiss={handle_all_dismiss}
      />
    </>
  );
}
