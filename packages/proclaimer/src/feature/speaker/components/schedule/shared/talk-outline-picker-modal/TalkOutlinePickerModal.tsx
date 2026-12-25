import { useState } from "react";
import {
  IonButton,
  IonButtons,
  IonCheckbox,
  IonContent,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonSearchbar,
  IonTitle,
  IonToolbar,
} from "@ionic/react";
import { checkmark, createOutline, pencilOutline } from "ionicons/icons";
import { ResponsiveModal } from "@amodeo/proclaimer/ui/components/display/responsive-modal/ResponsiveModal";
import { CloseIconButton } from "@amodeo/proclaimer/ui/components/inputs/button/icon/close/CloseIconButton";
import type { Outline } from "../../../../schemas/outline.ts";

export function talkOutlineLabel(outline: Outline): string {
  return [outline.id, outline.theme].filter(Boolean).join(" — ");
}

function compare_outline_ids(a: string, b: string): number {
  const a_number = Number.parseInt(a, 10);
  const b_number = Number.parseInt(b, 10);
  if (!Number.isNaN(a_number) && !Number.isNaN(b_number) && a_number !== b_number) {
    return a_number - b_number;
  }
  return a.localeCompare(b);
}

interface TalkOutlinePickerModalProps {
  is_open: boolean;
  outlines: Outline[];
  selected_id?: string;
  title?: string;
  on_select?: (outline: Outline) => void;
  on_dismiss: () => void;
  /** When provided with `on_toggle_link`, rows become checkboxes for the given
   * linked outline ids and toggling does not dismiss the modal. */
  linked_ids?: ReadonlySet<string>;
  on_toggle_link?: (outline: Outline, linked: boolean) => void;
  /** Checklist mode only: shows an "+ Add New Outline" row at the top. */
  on_add_outline?: () => void;
  /** Checklist mode only: shows an edit button on each outline row. */
  on_edit_outline?: (outline: Outline) => void;
}

/** Searchable picker over every talk outline, used when linking outlines to a speaker. */
export function TalkOutlinePickerModal({
  is_open,
  outlines,
  selected_id,
  title = "Select Outline",
  on_select,
  on_dismiss,
  linked_ids,
  on_toggle_link,
  on_add_outline,
  on_edit_outline,
}: TalkOutlinePickerModalProps) {
  const [query, set_query] = useState("");
  const checklist = on_toggle_link != null;

  const normalized_query = query.trim().toLowerCase();
  const filtered = [...outlines]
    .filter(
      (outline) =>
        !normalized_query || talkOutlineLabel(outline).toLowerCase().includes(normalized_query),
    )
    .sort((a, b) => compare_outline_ids(a.id, b.id));

  function handle_dismiss() {
    set_query("");
    on_dismiss();
  }

  function handle_select(outline: Outline) {
    on_select?.(outline);
    handle_dismiss();
  }

  return (
    <ResponsiveModal isOpen={is_open} onDidDismiss={handle_dismiss}>
      <IonHeader>
        <IonToolbar>
          <IonTitle>{title}</IonTitle>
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
          {checklist && on_add_outline ? (
            <IonItem button detail={false} onClick={on_add_outline}>
              <IonIcon icon={createOutline} slot="start" color="primary" />
              <IonLabel color="primary">Add New Outline</IonLabel>
            </IonItem>
          ) : null}
          {filtered.length === 0 ? (
            <IonItem lines="none">
              <IonLabel>No outlines found</IonLabel>
            </IonItem>
          ) : (
            filtered.map((outline) =>
              checklist ? (
                <IonItem key={outline.id}>
                  <IonCheckbox
                    slot="start"
                    checked={linked_ids?.has(outline.id) ?? false}
                    onIonChange={(event) => on_toggle_link(outline, event.detail.checked)}
                  />
                  <IonLabel>{talkOutlineLabel(outline)}</IonLabel>
                  {outline.id === selected_id ? (
                    <IonIcon icon={checkmark} slot="end" color="primary" />
                  ) : null}
                  {on_edit_outline ? (
                    <IonButton
                      slot="end"
                      size="small"
                      fill="clear"
                      aria-label={`Edit ${talkOutlineLabel(outline)}`}
                      onClick={() => on_edit_outline(outline)}
                    >
                      <IonIcon icon={pencilOutline} slot="icon-only" />
                    </IonButton>
                  ) : null}
                </IonItem>
              ) : (
                <IonItem
                  key={outline.id}
                  button
                  detail={false}
                  onClick={() => handle_select(outline)}
                >
                  <IonLabel>{talkOutlineLabel(outline)}</IonLabel>
                  {outline.id === selected_id ? (
                    <IonIcon icon={checkmark} slot="end" color="primary" />
                  ) : null}
                </IonItem>
              ),
            )
          )}
        </IonList>
      </IonContent>
    </ResponsiveModal>
  );
}
