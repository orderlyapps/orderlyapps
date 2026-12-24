import { useEffect, useRef, useState } from "react";
import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonInput,
  IonItem,
  IonList,
  IonSelect,
  IonSelectOption,
  IonTitle,
  IonToolbar,
} from "@ionic/react";
import { ResponsiveModal } from "@amodeo/proclaimer/ui/components/display/responsive-modal/ResponsiveModal";

export type CreditHours = Partial<Record<"ldc" | "bethel" | "hlc" | "school", number>>;
export type CreditType = keyof CreditHours;

const CREDIT_FIELDS: { key: CreditType; label: string }[] = [
  { key: "ldc", label: "LDC" },
  { key: "bethel", label: "Bethel" },
  { key: "hlc", label: "HLC" },
  { key: "school", label: "School" },
];

interface HourCreditsModalProps {
  is_open: boolean;
  on_dismiss: () => void;
  on_save: (credits: CreditHours) => void;
  initial_values: CreditHours;
}

// hours and credit entries are smallint columns — whole numbers 1–32767 only.
function parseHours(value: string): number | null {
  if (value.trim() === "") {
    return null;
  }
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    return null;
  }
  const hours = Math.trunc(parsed);
  return hours >= 1 ? Math.min(hours, 32767) : null;
}

/**
 * Adds an hour credit to a report: pick a credit type, enter its hours, save.
 * Only credit types not already on the report are offered.
 */
export function HourCreditsModal({
  is_open,
  on_dismiss,
  on_save,
  initial_values,
}: HourCreditsModalProps) {
  const [selected_type, set_selected_type] = useState<CreditType | "">("");
  const [hours_text, set_hours_text] = useState("");

  // Seed only when the modal opens so a refetched `initial_values` identity
  // mid-edit can't wipe in-progress changes.
  const was_open = useRef(false);
  useEffect(() => {
    const opened = is_open && !was_open.current;
    was_open.current = is_open;
    if (opened) {
      set_selected_type("");
      set_hours_text("");
    }
  }, [is_open]);

  const available_types = CREDIT_FIELDS.filter(({ key }) => initial_values[key] == null);
  const parsed_hours = parseHours(hours_text);

  const handle_save = () => {
    const merged: CreditHours = { ...initial_values };
    if (selected_type !== "" && parsed_hours != null) {
      merged[selected_type] = parsed_hours;
    }
    on_save(merged);
    on_dismiss();
  };

  return (
    <ResponsiveModal
      isOpen={is_open}
      onDidDismiss={on_dismiss}
      fullscreen={false}
      breakpoints={[0, 0.75, 1]}
      initialBreakpoint={0.75}
    >
      <IonHeader>
        <IonToolbar>
          <IonTitle>Hour credits</IonTitle>
          <IonButtons slot="start">
            <IonButton onClick={on_dismiss}>Cancel</IonButton>
          </IonButtons>
          <IonButtons slot="end">
            <IonButton onClick={handle_save}>Save</IonButton>
          </IonButtons>
        </IonToolbar>
      </IonHeader>
      <IonContent>
        <IonList inset>
          <IonItem style={{ paddingTop: 16 }}>
            <IonSelect
              label="Credit type"
              interface="popover"
              value={selected_type}
              onIonChange={(event) => set_selected_type(event.detail.value ?? "")}
            >
              {available_types.map(({ key, label }) => (
                <IonSelectOption key={key} value={key}>
                  {label}
                </IonSelectOption>
              ))}
            </IonSelect>
          </IonItem>
          <IonItem>
            <IonInput
              label="Hours"
              type="number"
              inputmode="numeric"
              min={0}
              disabled={selected_type === ""}
              style={{ textAlign: "right" }}
              value={hours_text}
              onIonInput={(event) => set_hours_text(event.detail.value ?? "")}
            />
          </IonItem>
        </IonList>
      </IonContent>
    </ResponsiveModal>
  );
}
