import { Fragment, useEffect, useState } from "react";
import {
  IonAccordion,
  IonAccordionGroup,
  IonButton,
  IonCheckbox,
  IonChip,
  IonItem,
  IonLabel,
  IonList,
  IonNote,
  IonSpinner,
} from "@ionic/react";
import { useLiveQuery } from "@tanstack/react-db";
import { publisherCollection, type Publisher } from "@amodeo/proclaimer/feature/publisher";
import { suburbCollection, streetCollection } from "@amodeo/proclaimer/feature/territory";
import {
  diffPublisherLocalRecords,
  normalizedPublisherLocalMap,
  type PublisherLocalImportAction,
  type PublisherLocalImportChange,
} from "@amodeo/proclaimer/database/rxdb/helper/publisherLocalExportImport";
import { Heading } from "@amodeo/proclaimer/ui/components/display/text/heading/Heading";
import { publisherLocalCollection } from "../../collections/publisher-local.ts";
import type {
  PublisherLocal,
  PublisherLocalAddress,
  PublisherLocalEmergencyContact,
  PublisherLocalPhone,
} from "../../schemas/publisher-local.ts";
import { formatDisplayValue } from "../publisher-local-details/components/address-list/_utils/address-helpers.ts";

export interface PreviewField {
  key: string;
  changeKey: string;
  action: PublisherLocalImportAction;
  label: string;
  value: string;
  previousValue?: string;
}

export interface PublisherImportPreviewItem {
  publisher_id: string;
  publisher_name: string;
  last_name: string;
  first_name: string;
  fields: PreviewField[];
  removal_count: number;
}

type NameLookup = { id?: string; name: string };

export function formatDate(date_str: string): string {
  const date = new Date(date_str);
  if (Number.isNaN(date.getTime())) return date_str;
  // "YYYY-MM-DD" parses as UTC midnight — format in UTC so the calendar day
  // doesn't shift in timezones behind UTC.
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
}

function formatPublisherName(publisher: Publisher | undefined, fallback_id: string): string {
  if (!publisher) return fallback_id;
  const first = publisher.display_name || publisher.first_name;
  const middle = publisher.middle_name ?? "";
  return middle ? `${publisher.last_name}, ${first} ${middle}` : `${publisher.last_name}, ${first}`;
}

function formatAddressValue(
  addr: PublisherLocalAddress,
  suburbs: NameLookup[],
  streets: NameLookup[],
): string {
  const formatted = formatDisplayValue(addr, suburbs, streets);
  return formatted === "-" && (addr.coordinates?.length ?? 0) >= 2
    ? `${addr.coordinates?.[1]}, ${addr.coordinates?.[0]}`
    : formatted;
}

function formatContactDetails(
  contact: PublisherLocalEmergencyContact,
  suburbs: NameLookup[],
  streets: NameLookup[],
): string {
  const phones = (contact.phone ?? []).map((p) => p.number);
  const emails = (contact.email ?? []).map((e) => e.address);
  const addresses = (contact.address ?? [])
    .map((a) => formatDisplayValue(a, suburbs, streets))
    .filter((v) => v !== "-");
  return [...phones, ...emails, ...addresses].join(" • ");
}

function contactDescription(contact: PublisherLocalEmergencyContact | undefined): string {
  if (!contact) return "";
  const name = `${contact.first_name} ${contact.last_name}`.trim();
  return contact.relationship ? `${name} - ${contact.relationship}` : name;
}

function formatContactValue(
  contact: PublisherLocalEmergencyContact,
  suburbs: NameLookup[],
  streets: NameLookup[],
): string {
  const description = contactDescription(contact);
  const details = formatContactDetails(contact, suburbs, streets);
  return details ? `${description} — ${details}` : description;
}

function formatContactScalarValue(contact: PublisherLocalEmergencyContact): string {
  const name = `${contact.first_name} ${contact.last_name}`.trim();
  const details = [
    name ? `Name: ${name}` : "",
    contact.relationship ? `Relationship: ${contact.relationship}` : "",
  ].filter(Boolean);
  return details.join(" • ") || "No name or relationship";
}

function formatDetailValue(
  field: "phone" | "address" | "email" | "photo",
  item: unknown,
  suburbs: NameLookup[],
  streets: NameLookup[],
): string {
  switch (field) {
    case "phone":
      return (item as PublisherLocalPhone).number;
    case "address":
      return formatAddressValue(item as PublisherLocalAddress, suburbs, streets);
    case "email":
      return (item as { address: string }).address;
    case "photo": {
      const photo = item as { label?: string };
      return photo.label || "Updated photo";
    }
  }
}

function formatDetailLabel(field: "phone" | "address" | "email" | "photo", item: unknown): string {
  if (field === "photo") return "Photo";
  const type_label = field === "phone" ? "Phone" : field === "address" ? "Address" : "Email";
  const label = (item as { label?: string }).label;
  return label ? `${label} ${type_label}` : type_label;
}

function formatImportChange(
  change: PublisherLocalImportChange,
  before: PublisherLocal | undefined,
  suburbs: NameLookup[],
  streets: NameLookup[],
): PreviewField {
  const base = {
    changeKey: change.key,
    action: change.action,
  };

  switch (change.type) {
    case "date": {
      const previous = before?.[change.field]?.value;
      return {
        ...base,
        key: change.field,
        label: change.field === "birth_date" ? "Date of Birth" : "Baptism Date",
        value: formatDate(change.value.value),
        previousValue: previous ? formatDate(previous) : undefined,
      };
    }
    case "detail": {
      const previous = (before?.[change.field] ?? []).find((item) => item.id === change.item.id);
      return {
        ...base,
        key: `${change.field}-${change.item.id}`,
        label: formatDetailLabel(change.field, change.item),
        value: formatDetailValue(change.field, change.item, suburbs, streets),
        previousValue: previous
          ? formatDetailValue(change.field, previous, suburbs, streets)
          : undefined,
      };
    }
    case "contact": {
      const previous = before?.emergency_contact?.find((item) => item.id === change.contact.id);
      const formatValue = (contact: PublisherLocalEmergencyContact) =>
        change.action === "update"
          ? formatContactScalarValue(contact)
          : formatContactValue(contact, suburbs, streets);
      return {
        ...base,
        key: `emergency-${change.contact.id}`,
        label: `Emergency Contact (${contactDescription(change.contact)})`,
        value: formatValue(change.contact),
        previousValue: previous ? formatValue(previous) : undefined,
      };
    }
    case "contact_detail": {
      const contact = before?.emergency_contact?.find((item) => item.id === change.contact_id);
      const previous = (contact?.[change.field] ?? []).find((item) => item.id === change.item.id);
      const detail_label = formatDetailLabel(change.field, change.item);
      const contact_name = contactDescription(contact);
      return {
        ...base,
        key: `emergency-${change.contact_id}-${change.field}-${change.item.id}`,
        label: contact_name
          ? `Emergency Contact ${detail_label} (${contact_name})`
          : `Emergency Contact ${detail_label}`,
        value: formatDetailValue(change.field, change.item, suburbs, streets),
        previousValue: previous
          ? formatDetailValue(change.field, previous, suburbs, streets)
          : undefined,
      };
    }
  }
}

export interface BuildImportPreviewInput {
  records: PublisherLocal[] | null;
  existing: PublisherLocal[];
  publishers: Publisher[];
  suburbs?: NameLookup[];
  streets?: NameLookup[];
}

export function buildImportPreviewItems({
  records,
  existing,
  publishers,
  suburbs = [],
  streets = [],
}: BuildImportPreviewInput): PublisherImportPreviewItem[] {
  if (!records) {
    return [];
  }

  const publisher_map = new Map<string, Publisher>();
  for (const p of publishers) {
    if (p.id) publisher_map.set(p.id, p);
  }

  const before_map = normalizedPublisherLocalMap(existing);
  const changes_by_publisher = new Map<string, PublisherLocalImportChange[]>();
  for (const change of diffPublisherLocalRecords(existing, records, before_map)) {
    const changes = changes_by_publisher.get(change.publisher_id) ?? [];
    changes.push(change);
    changes_by_publisher.set(change.publisher_id, changes);
  }

  return [...changes_by_publisher]
    .map(([publisher_id, changes]) => {
      const pub = publisher_map.get(publisher_id);
      return {
        publisher_id,
        publisher_name: formatPublisherName(pub, publisher_id),
        last_name: pub?.last_name ?? publisher_id,
        first_name: pub?.first_name ?? "",
        fields: changes.map((change) =>
          formatImportChange(change, before_map.get(publisher_id), suburbs, streets),
        ),
        removal_count: changes.filter((change) => change.action === "remove").length,
      };
    })
    .sort(
      (a, b) => a.last_name.localeCompare(b.last_name) || a.first_name.localeCompare(b.first_name),
    );
}

// Shared empty defaults — a fresh `[]` per render would churn the useEffect
// dependency array and loop the deferred diff forever.
const EMPTY_LOOKUPS: NameLookup[] = [];
const EMPTY_RECORDS: PublisherLocal[] = [];
const EMPTY_PUBLISHERS: Publisher[] = [];

export interface PublisherLocalImportPreview {
  items: PublisherImportPreviewItem[] | null;
  is_loading: boolean;
  is_error: boolean;
  excluded_change_keys: ReadonlySet<string>;
  selected_change_count: number;
  selected_removal_count: number;
  toggleChange: (field: PreviewField, checked: boolean) => void;
  selectAll: () => void;
  deselectAll: () => void;
}

/**
 * Diffs import records against existing data, deferred so the loading
 * indicator can paint first. Also owns the user's per-change selection so the
 * file and WebRTC import paths share identical behavior.
 */
export function usePublisherLocalImportPreview(
  records: PublisherLocal[] | null,
): PublisherLocalImportPreview {
  const local_query = useLiveQuery((q) => q.from({ pl: publisherLocalCollection }), []);
  const publishers_query = useLiveQuery((q) => q.from({ p: publisherCollection }), []);
  const suburbs_query = useLiveQuery((q) => q.from({ s: suburbCollection }), []);
  const streets_query = useLiveQuery((q) => q.from({ st: streetCollection }), []);

  const existing = (local_query.data ?? []) as PublisherLocal[];
  const publishers = (publishers_query.data ?? []) as Publisher[];
  const suburbs = (suburbs_query.data ?? []) as NameLookup[];
  const streets = (streets_query.data ?? []) as NameLookup[];

  const existing_docs = existing.length ? existing : EMPTY_RECORDS;
  const publisher_docs = publishers.length ? publishers : EMPTY_PUBLISHERS;
  const suburb_lookups = suburbs.length ? suburbs : EMPTY_LOOKUPS;
  const street_lookups = streets.length ? streets : EMPTY_LOOKUPS;

  // Only the on-device publisher data is correctness-critical. Publisher and
  // territory rows are cosmetic lookup data — the diff recomputes when they
  // arrive, but an offline/slow remote sync must not block importing.
  const existing_loading = local_query.isLoading;

  const [result, setResult] = useState<{
    records: PublisherLocal[] | null;
    existing: PublisherLocal[];
    publishers: Publisher[];
    suburbs: NameLookup[];
    streets: NameLookup[];
    items: PublisherImportPreviewItem[];
  } | null>(null);

  useEffect(() => {
    if (!records || existing_loading) {
      setResult(null);
      return;
    }
    // Defer the synchronous diff so the loading indicator can paint first.
    const timer = setTimeout(() => {
      setResult({
        records,
        existing: existing_docs,
        publishers: publisher_docs,
        suburbs: suburb_lookups,
        streets: street_lookups,
        items: buildImportPreviewItems({
          records,
          existing: existing_docs,
          publishers: publisher_docs,
          suburbs: suburb_lookups,
          streets: street_lookups,
        }),
      });
    }, 0);
    return () => clearTimeout(timer);
  }, [records, existing_loading, existing_docs, publisher_docs, suburb_lookups, street_lookups]);

  const items =
    records &&
    result &&
    result.records === records &&
    result.existing === existing_docs &&
    result.publishers === publisher_docs &&
    result.suburbs === suburb_lookups &&
    result.streets === street_lookups
      ? result.items
      : null;

  const [excluded_change_keys, setExcludedChangeKeys] = useState<ReadonlySet<string>>(new Set());

  useEffect(() => {
    setExcludedChangeKeys(new Set());
  }, [records]);

  function isSelected(field: PreviewField): boolean {
    return !excluded_change_keys.has(field.changeKey);
  }

  const selected_change_count = (items ?? []).reduce(
    (count, item) => count + item.fields.filter(isSelected).length,
    0,
  );
  const selected_removal_count = (items ?? []).reduce(
    (count, item) =>
      count + item.fields.filter((field) => field.action === "remove" && isSelected(field)).length,
    0,
  );

  function toggleChange(field: PreviewField, checked: boolean) {
    setExcludedChangeKeys((current) => {
      const next = new Set(current);
      if (checked) {
        next.delete(field.changeKey);
      } else {
        next.add(field.changeKey);
      }
      return next;
    });
  }

  function selectAll() {
    setExcludedChangeKeys(new Set());
  }

  function deselectAll() {
    const all = new Set<string>();
    for (const item of items ?? []) {
      for (const field of item.fields) {
        all.add(field.changeKey);
      }
    }
    setExcludedChangeKeys(all);
  }

  return {
    items,
    is_loading: Boolean(records) && (existing_loading || items === null),
    is_error: local_query.isError,
    excluded_change_keys,
    selected_change_count,
    selected_removal_count,
    toggleChange,
    selectAll,
    deselectAll,
  };
}

export interface ImportPreviewListProps {
  /** Null while the diff against existing data is still being computed. */
  items: PublisherImportPreviewItem[] | null;
  excluded_change_keys: ReadonlySet<string>;
  on_toggle_change: (field: PreviewField, checked: boolean) => void;
  on_select_all: () => void;
  on_deselect_all: () => void;
}

function FieldRow({
  field,
  selected,
  on_toggle_change,
}: {
  field: PreviewField;
  selected: boolean;
  on_toggle_change: (field: PreviewField, checked: boolean) => void;
}) {
  const is_removal = field.action === "remove";
  return (
    <IonItem lines="none">
      <IonCheckbox
        slot="end"
        checked={selected}
        aria-label={`${selected ? "Deselect" : "Select"} ${field.label}`}
        onIonChange={(event) => on_toggle_change(field, event.detail.checked)}
      />
      <IonLabel className="ion-text-wrap" style={{ margin: "0.375rem 0" }}>
        <p
          style={{
            color: is_removal ? "var(--ion-color-danger)" : undefined,
            fontWeight: "bold",
          }}
        >
          {is_removal ? `Remove ${field.label}` : field.label}
        </p>
        <div
          style={{
            display: "inline-grid",
            gridTemplateColumns: "auto auto",
            columnGap: "0.75rem",
            textAlign: "left",
            // These <p>s aren't direct slotted children of ion-label, so they
            // miss its ::slotted(p) styles — reapply the same size/margins here.
            fontSize: "0.875rem",
          }}
        >
          {field.previousValue != null && (
            <>
              <p style={{ margin: 0, color: "var(--ion-color-medium)" }}>Current:</p>
              <p
                style={{
                  margin: 0,
                  color: "var(--ion-color-step-600, var(--ion-text-color-step-400, #666666))",
                }}
              >
                {field.previousValue}
              </p>
            </>
          )}
          {!is_removal && (
            <>
              <p style={{ margin: 0, color: "var(--ion-color-medium)" }}>New:</p>
              <p
                style={{
                  margin: 0,
                  color: "var(--ion-color-step-600, var(--ion-text-color-step-400, #666666))",
                }}
              >
                {field.value}
              </p>
            </>
          )}
        </div>
      </IonLabel>
    </IonItem>
  );
}

interface PublisherSectionEntry {
  item: PublisherImportPreviewItem;
  fields: PreviewField[];
}

function PublisherSection({
  title,
  danger,
  entries,
  is_selected,
  on_toggle_change,
}: {
  title: string;
  danger?: boolean;
  entries: PublisherSectionEntry[];
  is_selected: (field: PreviewField) => boolean;
  on_toggle_change: (field: PreviewField, checked: boolean) => void;
}) {
  const [open_id, setOpenId] = useState<string | undefined>(undefined);
  if (entries.length === 0) return null;
  return (
    <Fragment>
      <div style={{ padding: "14px 4px 6px" }}>
        <Heading size="sm" color={danger ? "danger" : "primary"} bold>
          {title}
        </Heading>
      </div>
      <IonAccordionGroup
        onIonChange={(e) => {
          const value = e.detail.value;
          setOpenId(typeof value === "string" ? value : undefined);
        }}
      >
        {entries.map(({ item, fields }) => (
          <IonAccordion key={item.publisher_id} value={item.publisher_id}>
            <IonItem slot="header">
              <IonLabel className="ion-text-wrap">
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                  }}
                >
                  <span
                    style={
                      item.publisher_id === open_id
                        ? { fontWeight: "bold", fontSize: "1.1rem" }
                        : undefined
                    }
                  >
                    {item.publisher_name}
                  </span>
                  <IonChip
                    color={danger ? "danger" : "primary"}
                    style={{ marginInlineEnd: 8, marginBlock: 0, height: 24, fontSize: "0.8rem" }}
                  >
                    {fields.length}
                  </IonChip>
                </div>
              </IonLabel>
            </IonItem>
            <div slot="content" style={{ paddingBottom: "2.5rem" }}>
              <IonList>
                {fields.map((field) => (
                  <FieldRow
                    key={field.key}
                    field={field}
                    selected={is_selected(field)}
                    on_toggle_change={on_toggle_change}
                  />
                ))}
              </IonList>
            </div>
          </IonAccordion>
        ))}
      </IonAccordionGroup>
    </Fragment>
  );
}

export function ImportPreviewList({
  items,
  excluded_change_keys,
  on_toggle_change,
  on_select_all,
  on_deselect_all,
}: ImportPreviewListProps) {
  if (items === null) {
    return (
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 8,
        }}
      >
        <IonSpinner name="crescent" />
        <IonNote color="medium">Comparing with existing data…</IonNote>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <IonNote color="danger" style={{ display: "block", marginBottom: "0.5rem" }}>
        No publisher data changes found in this import.
      </IonNote>
    );
  }

  const is_selected = (field: PreviewField) => !excluded_change_keys.has(field.changeKey);

  const change_entries: PublisherSectionEntry[] = [];
  const removal_entries: PublisherSectionEntry[] = [];
  for (const item of items) {
    const changes = item.fields.filter((field) => field.action !== "remove");
    const removals = item.fields.filter((field) => field.action === "remove");
    if (changes.length > 0) change_entries.push({ item, fields: changes });
    if (removals.length > 0) removal_entries.push({ item, fields: removals });
  }

  return (
    <div style={{ textAlign: "left", width: "100%", maxWidth: 480, marginInline: "auto" }}>
      <IonNote style={{ display: "block", marginBottom: "0.25rem" }}>
        {items.length} publisher{items.length !== 1 ? "s" : ""} have changes. All changes are
        selected for import; deselect any you want to skip.
      </IonNote>
      <div
        style={{
          display: "flex",
          justifyContent: "flex-end",
          marginBottom: "0.5rem",
          marginInlineEnd: "-0.5rem",
        }}
      >
        <IonButton size="small" fill="clear" style={{ marginInline: 0 }} onClick={on_select_all}>
          Select all
        </IonButton>
        <IonButton size="small" fill="clear" style={{ marginInline: 0 }} onClick={on_deselect_all}>
          Deselect all
        </IonButton>
      </div>
      <PublisherSection
        title="Changes"
        entries={change_entries}
        is_selected={is_selected}
        on_toggle_change={on_toggle_change}
      />
      <PublisherSection
        title="Removals"
        danger
        entries={removal_entries}
        is_selected={is_selected}
        on_toggle_change={on_toggle_change}
      />
    </div>
  );
}
