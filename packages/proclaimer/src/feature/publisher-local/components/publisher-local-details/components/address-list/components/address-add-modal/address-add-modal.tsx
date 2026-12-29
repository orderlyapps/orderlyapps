import { useEffect, useState } from "react";
import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonList,
  IonTitle,
  IonToolbar,
} from "@ionic/react";
import type { Street, Suburb } from "@amodeo/proclaimer/feature/territory";
import { ResponsiveModal } from "../../../../../../../../ui/components/display/responsive-modal/ResponsiveModal.tsx";
import { CloseIconButton } from "../../../../../../../../ui/components/inputs/button/icon/close/CloseIconButton.tsx";
import { TextInput } from "../../../../../../../../ui/components/inputs/text/TextInput.tsx";
import { Select } from "../../../../../../../../ui/components/inputs/select/Select.tsx";
import { DeleteTextButton } from "../../../../../../../../ui/components/inputs/button/text/delete/DeleteTextButton.tsx";
import { Space } from "../../../../../../../../ui/components/layout/space/Space.tsx";
import { SuburbSelect } from "../../../../../../../map/components/suburb-select/SuburbSelect.tsx";
import { StreetSelect } from "../../../../../../../map/components/street-select/StreetSelect.tsx";
import { geocodeAddress } from "../../../../../../../../ui/vendor/mapbox/geocode-address.ts";
import {
  publisherLocalCollection,
  upsertPublisherLocal,
  createVersion,
  touchVersion,
  type Address,
} from "../../../../../../index.ts";
import type { AddressValue } from "../../../../../../../../ui/components/inputs/address/types.ts";

type AddressEntry = NonNullable<Address>[number];

const label_options = ["Home", "Work", "Other"];

interface Props {
  is_open: boolean;
  on_dismiss: () => void;
  publisher_id: string;
  entry?: AddressEntry | null;
  address_value?: AddressValue;
}

function toSuburb(ref: { id: string; name: string; bbox?: number[] }): Suburb {
  return { id: ref.id, congregation_id: "", name: ref.name, bbox: ref.bbox ?? [] };
}

function toStreet(ref: { id: string; name: string }, suburb_id: string | undefined): Street {
  return {
    id: ref.id,
    congregation_id: "",
    suburb_id: suburb_id ?? "",
    name: ref.name,
    coordinates: [],
  };
}

export function AddressAddModal({
  is_open,
  on_dismiss,
  publisher_id,
  entry,
  address_value: initial_value,
}: Props) {
  const [label, set_label] = useState("");
  const [suburb, set_suburb] = useState<Suburb | undefined>(undefined);
  const [street, set_street] = useState<Street | undefined>(undefined);
  const [house_number, set_house_number] = useState("");
  const [unit_number, set_unit_number] = useState("");
  const [saving, set_saving] = useState(false);

  useEffect(() => {
    if (!is_open) return;
    set_label(entry?.label ?? "");
    const suburb_ref = initial_value?.suburb;
    const street_ref = initial_value?.street;
    const initial_suburb = suburb_ref ? toSuburb(suburb_ref) : undefined;
    set_suburb(initial_suburb);
    set_street(street_ref ? toStreet(street_ref, initial_suburb?.id) : undefined);
    set_house_number(initial_value?.house_number ?? "");
    set_unit_number(initial_value?.unit_number ?? "");
  }, [is_open, entry, initial_value]);

  function handle_suburb_select(selected: Suburb) {
    set_suburb(selected);
    set_street(undefined);
    set_house_number("");
    set_unit_number("");
  }

  function handle_street_select(selected: Street) {
    set_street(selected);
    set_house_number("");
    set_unit_number("");
  }

  async function handle_save() {
    if (!suburb || !street || saving) return;
    set_saving(true);
    try {
      const bbox = suburb.bbox;
      let coordinates: number[] | undefined = initial_value?.coordinates ?? entry?.coordinates;
      if (house_number.trim() && bbox.length === 4) {
        const feature = await geocodeAddress(
          {
            address_number: house_number.trim(),
            street: street.name,
            place: suburb.name,
          },
          { bbox: bbox as [number, number, number, number] },
        );
        if (feature) {
          coordinates = [...feature.geometry.coordinates];
        }
      }
      const id = entry?.id ?? crypto.randomUUID();
      const version = entry?.version ?? createVersion();
      const address_data = {
        label,
        suburb: suburb.id ?? suburb.name,
        street: street.id ?? "",
        house_number: house_number.trim(),
        unit_number: unit_number.trim(),
        coordinates,
      };
      upsertPublisherLocal(publisher_id, (draft) => {
        const current_address = draft.address ?? [];
        const updated = current_address.map((a) =>
          a.id === id ? { ...a, ...address_data, version: touchVersion(a.version) } : a,
        );
        if (!current_address.some((a) => a.id === id)) {
          updated.push({ id, ...address_data, version });
        }
        draft.address = updated;
        draft.version = touchVersion(draft.version);
      });
      on_dismiss();
    } finally {
      set_saving(false);
    }
  }

  function handle_delete() {
    if (!entry) return;
    publisherLocalCollection.update(publisher_id, (draft) => {
      draft.address = (draft.address ?? []).filter((a) => a.id !== entry.id);
      draft.version = touchVersion(draft.version);
    });
    on_dismiss();
  }

  const can_save = !!label.trim() && !!suburb && !!street;

  return (
    <ResponsiveModal isOpen={is_open} onDidDismiss={on_dismiss}>
      <IonHeader>
        <IonToolbar>
          <IonTitle>{entry ? "Edit" : "Add"} Address</IonTitle>
          <IonButtons slot="start">
            <CloseIconButton on_click={on_dismiss} skip_confirmation />
          </IonButtons>
          <IonButtons slot="end">
            <IonButton strong disabled={!can_save || saving} onClick={handle_save}>
              {saving ? "Saving…" : "Save"}
            </IonButton>
          </IonButtons>
        </IonToolbar>
      </IonHeader>
      <IonContent>
        <IonList>
          <Select
            label="Type"
            value={label}
            placeholder="Select type"
            options={label_options.map((l) => ({ label: l, value: l }))}
            on_change={(value) => set_label(value as string)}
          />
          <SuburbSelect
            label="Suburb"
            value={suburb}
            placeholder="Choose a suburb..."
            onSelect={handle_suburb_select}
          />
          <StreetSelect
            label="Street"
            value={street}
            placeholder="Choose a street..."
            disabled={!suburb}
            suburbId={suburb?.id}
            suburb={suburb}
            onSelect={handle_street_select}
            onSuburbSelect={handle_suburb_select}
          />
          <TextInput
            label="House Number"
            value={house_number}
            placeholder="Enter house number..."
            disabled={!street}
            on_change={set_house_number}
          />
          <TextInput
            label="Unit Number"
            value={unit_number}
            placeholder="Enter unit number..."
            disabled={!house_number}
            on_change={set_unit_number}
          />
        </IonList>

        <Space size="lg" />

        {entry && (
          <DeleteTextButton
            label="Delete Address"
            alert_header="Delete Address"
            alert_message={`Delete ${entry.label}?`}
            on_click={handle_delete}
          />
        )}
      </IonContent>
    </ResponsiveModal>
  );
}
