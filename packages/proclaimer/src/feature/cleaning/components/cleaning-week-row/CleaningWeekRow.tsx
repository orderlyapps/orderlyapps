import { IonItem, IonLabel } from "@ionic/react";
import type { CleaningScheduleOption, CleaningWeek } from "../../hooks/use-cleaning-schedules.ts";
import { CleaningAssignmentSelect } from "../cleaning-assignment-select/CleaningAssignmentSelect.tsx";

interface CleaningWeekRowProps {
  week: CleaningWeek;
  is_last: boolean;
  can_edit: boolean;
  group_options: CleaningScheduleOption[];
  group_names: Map<string, string>;
  on_major_change: (week_id: string, group_id: string) => void;
  on_minor_change: (week_id: string, group_id: string) => void;
}

function WeekLabel({ label, event_label }: { label: string; event_label: string | null }) {
  return (
    <p style={{ color: "var(--ion-text-color)", fontWeight: 600 }}>
      {label}
      {event_label && (
        <span style={{ fontWeight: 400, color: "var(--ion-color-medium)" }}> — {event_label}</span>
      )}
    </p>
  );
}

function AssignmentLine({ label, group_name }: { label: string; group_name: string | null }) {
  return (
    <div style={{ flex: 1, paddingTop: 2, fontSize: 13, color: "var(--ion-color-medium)" }}>
      {label}:{" "}
      <span style={{ color: group_name ? "var(--ion-color-dark)" : undefined }}>
        {group_name ?? "—"}
      </span>
    </div>
  );
}

export function CleaningWeekRow({
  week,
  is_last,
  can_edit,
  group_options,
  group_names,
  on_major_change,
  on_minor_change,
}: CleaningWeekRowProps) {
  if (can_edit) {
    const lines = is_last ? "none" : "full";
    return (
      <>
        <IonItem lines="none" style={{ "--min-height": "44px" }}>
          <IonLabel>
            <WeekLabel label={week.week_label} event_label={week.event_label} />
          </IonLabel>
        </IonItem>
        <div style={{ display: "flex" }}>
          <CleaningAssignmentSelect
            label="Thorough"
            value={week.major_group_id}
            options={group_options}
            lines={lines}
            on_change={(group_id) => on_major_change(week.week_id, group_id)}
          />
          <CleaningAssignmentSelect
            label="Light"
            value={week.minor_group_id}
            options={group_options}
            lines={lines}
            on_change={(group_id) => on_minor_change(week.week_id, group_id)}
          />
        </div>
      </>
    );
  }

  const major_name = week.major_group_id ? (group_names.get(week.major_group_id) ?? null) : null;
  const minor_name = week.minor_group_id ? (group_names.get(week.minor_group_id) ?? null) : null;

  return (
    <IonItem lines={is_last ? "none" : "inset"} style={{ "--min-height": "52px" }}>
      <IonLabel style={{ marginBlock: 8 }}>
        <WeekLabel label={week.week_label} event_label={week.event_label} />
        <div style={{ display: "flex", gap: 16 }}>
          <AssignmentLine label="Thorough" group_name={major_name} />
          <AssignmentLine label="Light" group_name={minor_name} />
        </div>
      </IonLabel>
    </IonItem>
  );
}
