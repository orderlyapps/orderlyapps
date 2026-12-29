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
import { usePermissions } from "@amodeo/proclaimer/feature/permission";
import type { ParticipationType } from "../../utils/participation-type-map.ts";
import type {
  GenderFilter,
  MidweekSortBy,
  PublisherSelectorSettings,
} from "../../hooks/use-selector-settings/use-selector-settings.ts";
import { usesGenderFilter } from "../../hooks/use-selector-settings/use-selector-settings.ts";
import { AddMidweekMeetingParticipantModal } from "../../../../../../participation/add-midweek-meeting-participant-modal/AddMidweekMeetingParticipantModal.tsx";
import { midweekMeetingParticipationTypeLabels } from "../../../../../../../utils/midweek-meeting-participation-type-labels.ts";

const genderOptions: { label: string; value: GenderFilter }[] = [
  { label: "Both", value: "all" },
  { label: "Male", value: "male" },
  { label: "Female", value: "female" },
];

const matchGenderOption: { label: string; value: GenderFilter } = {
  label: "Match",
  value: "match",
};

const sortOptions: { label: string; value: MidweekSortBy }[] = [
  { label: "This", value: "same_type" },
  { label: "Any", value: "any" },
];

const participationTypeOptions: { label: string; value: ParticipationType }[] = [
  { label: "Prayer", value: "prayer" },
  { label: "Treasures", value: "treasures" },
  { label: "Gems", value: "gems" },
  { label: "Bible Reading", value: "bible_reading" },
  { label: "Apply", value: "apply" },
  { label: "Assistant", value: "assistant" },
  { label: "Chairman", value: "chairman" },
  { label: "Counselor", value: "counselor" },
  { label: "Living", value: "living" },
  { label: "CBS Conductor", value: "cbs_conductor" },
  { label: "CBS Reader", value: "cbs_reader" },
];

interface SettingsAccordionProps {
  participation_type: ParticipationType;
  settings: PublisherSelectorSettings;
  on_change: (patch: Partial<PublisherSelectorSettings>) => void;
}

export function SettingsAccordion({
  participation_type,
  settings,
  on_change,
}: SettingsAccordionProps) {
  const { value, onIonChange } = useAccordionState(
    localStorageKeyWithVariant("midweekSelectorAccordion", participation_type),
    undefined,
  );
  const [add_modal_open, set_add_modal_open] = useState(false);
  const permissions = usePermissions();
  const can_edit =
    permissions.has_midweek_meeting_overseer ||
    permissions.has_congregation_admin ||
    permissions.is_super_admin;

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
                {usesGenderFilter(participation_type) && (
                  <IonItem>
                    <IonSelect
                      label="Filter"
                      labelPlacement="stacked"
                      interface="popover"
                      value={settings.gender}
                      onIonChange={(event) =>
                        on_change({ gender: event.detail.value as GenderFilter })
                      }
                    >
                      {(participation_type === "assistant"
                        ? [matchGenderOption, ...genderOptions]
                        : genderOptions
                      ).map((option) => (
                        <IonSelectOption key={option.value} value={option.value}>
                          {option.label}
                        </IonSelectOption>
                      ))}
                    </IonSelect>
                  </IonItem>
                )}
                <IonItem>
                  <IonSelect
                    label="Sort By"
                    labelPlacement="stacked"
                    interface="popover"
                    value={settings.sort_by}
                    onIonChange={(event) =>
                      on_change({ sort_by: event.detail.value as MidweekSortBy })
                    }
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
                    value={settings.stat_participation_types}
                    onIonChange={(event) => {
                      const value = event.detail.value as ParticipationType[] | undefined;
                      if (Array.isArray(value)) {
                        on_change({ stat_participation_types: value });
                      }
                    }}
                  >
                    {participationTypeOptions.map((option) => (
                      <IonSelectOption key={option.value} value={option.value}>
                        {option.label}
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
      <AddMidweekMeetingParticipantModal
        participation_id={participation_type}
        modal_title={`${midweekMeetingParticipationTypeLabels[participation_type]} Participant`}
        is_open={add_modal_open}
        on_dismiss={() => set_add_modal_open(false)}
      />
    </>
  );
}
