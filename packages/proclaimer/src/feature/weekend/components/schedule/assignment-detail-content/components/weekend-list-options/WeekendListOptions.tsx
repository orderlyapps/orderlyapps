import { useState } from "react";
import {
  IonAccordion,
  IonAccordionGroup,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonSelect,
  IonSelectOption,
} from "@ionic/react";
import { addOutline } from "ionicons/icons";
import { localStorageKeyWithVariant } from "@amodeo/proclaimer/util/localStorageKeys";
import { useAccordionState } from "@amodeo/proclaimer/util/hooks/use-accordion-state";
import { AddWeekendParticipantModal } from "../../../../participation/add-weekend-participant-modal/AddWeekendParticipantModal.tsx";
import {
  weekendAssignmentLabels,
  type WeekendAssignmentID,
} from "../../../../../schemas/weekend-assignment.ts";
import {
  weekendStatTypeLabels,
  weekendStatTypes,
  type WeekendSortBy,
  type WeekendStatType,
} from "../../../../../utils/weekend-assignments.ts";

const sortOptions: { label: string; value: WeekendSortBy }[] = [
  { label: "This", value: "same_type" },
  { label: "Any", value: "any" },
];

const statTypeOptions = weekendStatTypes.map((type) => ({
  label: weekendStatTypeLabels[type],
  value: type,
}));

interface WeekendListOptionsProps {
  assignment_id: string;
  participation_id: WeekendAssignmentID;
  can_edit: boolean;
  sort_by: WeekendSortBy;
  stat_types: WeekendStatType[];
  on_sort_by_change: (sort_by: WeekendSortBy) => void;
  on_stat_types_change: (stat_types: WeekendStatType[]) => void;
}

export function WeekendListOptions({
  assignment_id,
  participation_id,
  can_edit,
  sort_by,
  stat_types,
  on_sort_by_change,
  on_stat_types_change,
}: WeekendListOptionsProps) {
  const { value, onIonChange } = useAccordionState(
    localStorageKeyWithVariant("weekendSelectorAccordion", assignment_id),
    undefined,
  );
  const [add_modal_open, set_add_modal_open] = useState(false);

  return (
    <>
      <IonList inset>
        <IonAccordionGroup value={value} onIonChange={onIonChange}>
          <IonAccordion value="settings">
            <IonItem slot="header" lines="none">
              <IonLabel style={{ fontWeight: 700 }}>List Options</IonLabel>
            </IonItem>
            <div slot="content" className="ion-padding-bottom">
              <IonList>
                <IonItem>
                  <IonSelect
                    label="Sort By"
                    labelPlacement="stacked"
                    interface="popover"
                    value={sort_by}
                    onIonChange={(event) => on_sort_by_change(event.detail.value as WeekendSortBy)}
                  >
                    {sortOptions.map((option) => (
                      <IonSelectOption key={option.value} value={option.value}>
                        {option.label}
                      </IonSelectOption>
                    ))}
                  </IonSelect>
                </IonItem>
                <IonItem>
                  <IonSelect
                    label="Any Stat Calculated From:"
                    labelPlacement="stacked"
                    interface="popover"
                    multiple
                    value={stat_types}
                    onIonChange={(event) => {
                      const value = event.detail.value as WeekendStatType[] | undefined;
                      if (Array.isArray(value)) {
                        on_stat_types_change(value);
                      }
                    }}
                  >
                    {statTypeOptions.map((type) => (
                      <IonSelectOption key={type.value} value={type.value}>
                        {type.label}
                      </IonSelectOption>
                    ))}
                  </IonSelect>
                </IonItem>
                {can_edit && (
                  <IonItem
                    button
                    detail={false}
                    lines="none"
                    onClick={() => set_add_modal_open(true)}
                  >
                    <IonIcon icon={addOutline} slot="start" color="primary" />
                    <IonLabel color="primary">Add Participant</IonLabel>
                  </IonItem>
                )}
              </IonList>
            </div>
          </IonAccordion>
        </IonAccordionGroup>
      </IonList>
      <AddWeekendParticipantModal
        participation_id={participation_id}
        modal_title={`${weekendAssignmentLabels[participation_id]} Participant`}
        is_open={add_modal_open}
        on_dismiss={() => set_add_modal_open(false)}
      />
    </>
  );
}
