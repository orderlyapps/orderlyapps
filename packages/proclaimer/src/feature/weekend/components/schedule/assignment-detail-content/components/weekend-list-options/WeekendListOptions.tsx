import { useState } from "react";
import { IonAccordion, IonAccordionGroup, IonIcon, IonItem, IonLabel, IonList } from "@ionic/react";
import { addOutline } from "ionicons/icons";
import { AlertMultiSelect } from "@amodeo/proclaimer/ui/components/inputs/alert-multi-select/AlertMultiSelect";
import { Select } from "@amodeo/proclaimer/ui/components/inputs/select/Select";
import { Heading } from "@amodeo/proclaimer/ui/components/display/text/heading/Heading";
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
      <IonAccordionGroup value={value} onIonChange={onIonChange}>
        <IonAccordion value="settings">
          <IonItem slot="header">
            <IonLabel>
              <Heading>List Options</Heading>
            </IonLabel>
          </IonItem>
          <div slot="content" className="ion-padding-bottom">
            <Select
              label="Sort By"
              value={sort_by}
              options={sortOptions}
              on_change={(value) => on_sort_by_change(value as WeekendSortBy)}
            />
            <AlertMultiSelect
              label="Any Stat Calculated From"
              options={statTypeOptions}
              selected={stat_types}
              on_change={(selected) => on_stat_types_change(selected)}
            />
            {can_edit && (
              <IonList className="ion-margin" inset>
                <IonItem button detail={false} onClick={() => set_add_modal_open(true)}>
                  <IonIcon icon={addOutline} slot="start" color="primary" />
                  <IonLabel color="primary">Add Participant</IonLabel>
                </IonItem>
              </IonList>
            )}
          </div>
        </IonAccordion>
      </IonAccordionGroup>
      <AddWeekendParticipantModal
        participation_id={participation_id}
        modal_title={`${weekendAssignmentLabels[participation_id]} Participant`}
        is_open={add_modal_open}
        on_dismiss={() => set_add_modal_open(false)}
      />
    </>
  );
}
