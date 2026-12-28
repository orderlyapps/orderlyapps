import { IonItem, IonLabel, IonList } from "@ionic/react";
import { Body } from "@amodeo/proclaimer/ui/components/display/text/body/Body";
import { MonthHeader } from "@amodeo/proclaimer/ui/components/display/month-header/MonthHeader";
import { Spinner } from "@amodeo/proclaimer/ui/components/display/spinner/Spinner";
import { useCleaningSchedules } from "../../hooks/use-cleaning-schedules.ts";
import { CleaningWeekRow } from "../cleaning-week-row/CleaningWeekRow.tsx";

export function CleaningList() {
  const {
    months,
    group_options,
    is_loading,
    can_edit,
    congregation_id,
    on_major_change,
    on_minor_change,
  } = useCleaningSchedules();

  const group_names = new Map(
    group_options.filter((option) => option.value !== "").map((o) => [o.value, o.label]),
  );
  const select_options = group_options.map((option) =>
    option.value === "" ? { ...option, label: "Unassigned" } : option,
  );

  if (is_loading) {
    return <Spinner className="flex-center" />;
  }

  if (months.length === 0) {
    return (
      <IonList>
        <IonItem lines="none">
          <IonLabel>
            <Body>No cleaning assignments scheduled.</Body>
          </IonLabel>
        </IonItem>
      </IonList>
    );
  }

  const editable = can_edit && Boolean(congregation_id);

  return (
    <>
      {months.map((month) => (
        <div key={month.label}>
          <MonthHeader label={month.label} />
          <IonList style={{ marginTop: 4 }}>
            {month.weeks.map((week, index) => (
              <CleaningWeekRow
                key={week.week_id}
                week={week}
                is_last={index === month.weeks.length - 1}
                can_edit={editable}
                group_options={select_options}
                group_names={group_names}
                on_major_change={on_major_change}
                on_minor_change={on_minor_change}
              />
            ))}
          </IonList>
        </div>
      ))}
    </>
  );
}
