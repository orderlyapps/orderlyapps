import { useState } from "react";
import { IonList } from "@ionic/react";
import {
  familyHeadLabel,
  GENDER_LABELS,
  isArchived,
  isRemoved,
  publisherCollection,
  publisherGenderOptions,
  publisherStandingLabel,
  publisherStandingOptions,
  publisherTypeLabel,
  publisherTypeOptions,
  type Publisher,
} from "@amodeo/proclaimer/feature/publisher";
import {
  createVersion,
  touchVersion,
  upsertPublisherLocal,
  type PublisherLocal,
} from "@amodeo/proclaimer/feature/publisher-local";
import { DetailItem } from "../detail-item/DetailItem.tsx";
import { SectionHeader } from "../section-header/SectionHeader.tsx";
import { DetailDateModal, DetailOptionModal, FamilyHeadModal } from "./DetailsModals.tsx";

const GENDER_OPTIONS = publisherGenderOptions();

function formatDate(value: string | undefined): string {
  if (!value) return "None";
  const date = new Date(`${value.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString();
}

type EditTarget =
  | { kind: "option"; field: "standing" | "type" | "gender"; title: string; selected: string }
  | { kind: "date"; field: "birth_date" | "baptism_date"; title: string; value: string | null }
  | { kind: "family_head" };

interface Props {
  publisher: Publisher & { id?: string };
  publishers: Publisher[];
  local: PublisherLocal | undefined;
  can_edit: boolean;
}

export function DetailsSection({ publisher, publishers, local, can_edit }: Props) {
  const [editing, set_editing] = useState<EditTarget | null>(null);

  const standing = publisherStandingLabel(publisher);
  const type = publisherTypeLabel(publisher);
  const gender = GENDER_LABELS[publisher.gender];
  const status = isArchived(publisher) ? "Archived" : isRemoved(publisher) ? "Removed" : null;
  const birth_date = local?.birth_date?.value;
  const baptism_date = local?.baptism_date?.value;

  const save_publisher_field = (field: "standing" | "type" | "gender", value: string) => {
    const id = publisher.id;
    if (typeof id !== "string") return;
    publisherCollection.update(id, (draft) => {
      if (field === "standing") {
        draft.standing = value as Publisher["standing"];
      } else if (field === "type") {
        draft.type = value as Publisher["type"];
      } else {
        draft.gender = value as Publisher["gender"];
      }
    });
  };

  const save_family_head = (head_id: string | null) => {
    const id = publisher.id;
    if (typeof id !== "string") return;
    publisherCollection.update(id, (draft) => {
      draft.family_id = head_id;
    });
  };

  const save_date = (field: "birth_date" | "baptism_date", value: string | null) => {
    const id = publisher.id;
    if (typeof id !== "string") return;
    upsertPublisherLocal(id, (draft) => {
      if (value) {
        const previous = draft[field];
        draft[field] = {
          value,
          version: previous?.version ? touchVersion(previous.version) : createVersion(),
        };
      } else {
        delete draft[field];
      }
      draft.version = touchVersion(draft.version);
    });
  };

  const open_option_edit = (
    field: "standing" | "type" | "gender",
    title: string,
    selected: string,
  ) => {
    set_editing({ kind: "option", field, title, selected });
  };

  return (
    <div>
      <SectionHeader title="Details" />
      <IonList>
        {(standing || can_edit) && (
          <DetailItem
            label="Standing"
            value={standing}
            on_edit={
              can_edit
                ? () => open_option_edit("standing", "Standing", publisher.standing)
                : undefined
            }
          />
        )}
        {(type || can_edit) && (
          <DetailItem
            label="Type"
            value={type}
            on_edit={can_edit ? () => open_option_edit("type", "Type", publisher.type) : undefined}
          />
        )}
        {(gender || can_edit) && (
          <DetailItem
            label="Gender"
            value={gender}
            on_edit={
              can_edit ? () => open_option_edit("gender", "Gender", publisher.gender) : undefined
            }
          />
        )}
        {status && <DetailItem label="Status" value={status} />}
        <DetailItem
          label="Family Head"
          value={familyHeadLabel(publisher, publishers)}
          on_edit={can_edit ? () => set_editing({ kind: "family_head" }) : undefined}
        />
        {(birth_date || can_edit) && (
          <DetailItem
            label="Date of Birth"
            value={birth_date ? formatDate(birth_date) : "None"}
            on_edit={
              can_edit
                ? () =>
                    set_editing({
                      kind: "date",
                      field: "birth_date",
                      title: "Date of Birth",
                      value: birth_date ?? null,
                    })
                : undefined
            }
          />
        )}
        {(baptism_date || can_edit) && (
          <DetailItem
            label="Baptism Date"
            value={baptism_date ? formatDate(baptism_date) : "None"}
            on_edit={
              can_edit
                ? () =>
                    set_editing({
                      kind: "date",
                      field: "baptism_date",
                      title: "Baptism Date",
                      value: baptism_date ?? null,
                    })
                : undefined
            }
          />
        )}
      </IonList>
      <DetailOptionModal
        is_open={editing?.kind === "option"}
        title={editing?.kind === "option" ? editing.title : ""}
        options={
          editing?.kind === "option"
            ? editing.field === "standing"
              ? publisherStandingOptions()
              : editing.field === "type"
                ? publisherTypeOptions()
                : GENDER_OPTIONS
            : []
        }
        selected={editing?.kind === "option" ? editing.selected : ""}
        on_select={(value) => {
          if (editing?.kind === "option") {
            save_publisher_field(editing.field, value);
          }
          set_editing(null);
        }}
        on_dismiss={() => set_editing(null)}
      />
      <DetailDateModal
        is_open={editing?.kind === "date"}
        title={editing?.kind === "date" ? editing.title : ""}
        value={editing?.kind === "date" ? editing.value : null}
        on_select={(date) => {
          if (editing?.kind === "date") {
            save_date(editing.field, date);
          }
          set_editing(null);
        }}
        on_clear={() => {
          if (editing?.kind === "date") {
            save_date(editing.field, null);
          }
          set_editing(null);
        }}
        on_dismiss={() => set_editing(null)}
      />
      <FamilyHeadModal
        is_open={editing?.kind === "family_head"}
        publisher={publisher}
        publishers={publishers}
        on_save={save_family_head}
        on_dismiss={() => set_editing(null)}
      />
    </div>
  );
}
