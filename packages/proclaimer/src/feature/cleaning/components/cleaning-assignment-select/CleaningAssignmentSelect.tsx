import { IonItem, IonSelect, IonSelectOption } from "@ionic/react";
import type { CleaningScheduleOption } from "../../hooks/use-cleaning-schedules.ts";

interface CleaningAssignmentSelectProps {
  label: string;
  value: string | null;
  options: CleaningScheduleOption[];
  disabled?: boolean;
  lines?: "full" | "inset" | "none";
  on_change: (value: string) => void;
}

export function CleaningAssignmentSelect({
  label,
  value,
  options,
  disabled = false,
  lines,
  on_change,
}: CleaningAssignmentSelectProps) {
  return (
    <IonItem lines={lines} style={{ flex: 1 }}>
      <IonSelect
        label={label}
        labelPlacement="stacked"
        interface="popover"
        value={value ?? ""}
        disabled={disabled}
        onIonChange={(event) => on_change(event.detail.value as string)}
      >
        {options.map((option) => (
          <IonSelectOption key={option.value} value={option.value}>
            {option.label}
          </IonSelectOption>
        ))}
      </IonSelect>
    </IonItem>
  );
}
