import type {
  PublisherLocal,
  PublisherLocalAddress,
  PublisherLocalEmail,
  PublisherLocalEmergencyContact,
  PublisherLocalPhone,
  PublisherLocalPhoto,
  Version,
} from "../../../feature/publisher-local/schemas/publisher-local.js";
import {
  isPublisherLocalRecord,
  validatePublisherLocalImportRecords,
} from "../../../feature/publisher-local/schemas/publisher-local.js";
import { formatPhoneNumber } from "../../../feature/publisher-local/utils/phone.js";
import { rxdb } from "../database.js";
/**
 * Fields that are always included in an export. These are required by the
 * schema (primary key, identity, version metadata) and must be present for the
 * exported data to remain valid for re-import.
 */
export const ALWAYS_EXPORTED_PUBLISHER_FIELDS = [
  "publisher_id",
  "confidential_id",
  "version",
] as const satisfies readonly (keyof PublisherLocal)[];

/**
 * Optional fields the user may opt-in to include in an export.
 */
export const OPTIONAL_PUBLISHER_EXPORT_FIELDS = [
  "phone",
  "address",
  "email",
  "emergency_contact",
  "photo",
  "birth_date",
  "baptism_date",
] as const satisfies readonly (keyof PublisherLocal)[];

export type OptionalPublisherExportField = (typeof OPTIONAL_PUBLISHER_EXPORT_FIELDS)[number];

/** File extensions accepted by the import picker (.ord/.json are legacy exports; .txt is share-compatible). */
export const PUBLISHER_LOCAL_FILE_ACCEPT = ".publishers,.ord,.json,.txt";

/**
 * Reduces records to the always-included identity fields plus the selected
 * optional details. Selected fields that a record lacks are written
 * explicitly (empty array / empty date) so the receiver treats them as
 * authoritative and can apply removals; unselected fields are omitted
 * entirely so the receiver leaves its existing data for them untouched.
 */
export function filterPublisherLocalExportFields(
  records: PublisherLocal[],
  selectedOptionalFields: readonly OptionalPublisherExportField[],
): PublisherLocal[] {
  const allowedKeys = new Set<keyof PublisherLocal>([
    ...ALWAYS_EXPORTED_PUBLISHER_FIELDS,
    ...selectedOptionalFields,
  ]);
  return records.map((record) => {
    const filtered: Partial<PublisherLocal> = {};
    for (const key of Object.keys(record) as (keyof PublisherLocal)[]) {
      if (allowedKeys.has(key)) {
        (filtered as Record<string, unknown>)[key] = record[key];
      }
    }
    for (const key of selectedOptionalFields) {
      if (filtered[key] !== undefined) continue;
      (filtered as Record<string, unknown>)[key] =
        key === "birth_date" || key === "baptism_date"
          ? { value: "", version: emptyVersion() }
          : [];
    }
    if (Array.isArray(filtered.emergency_contact)) {
      filtered.emergency_contact = filtered.emergency_contact.map((contact) => ({
        ...contact,
        email: contact.email ?? [],
        phone: contact.phone ?? [],
        address: contact.address ?? [],
      }));
    }
    return filtered as PublisherLocal;
  });
}

export function buildPublisherLocalExport(
  records: PublisherLocal[],
  selectedOptionalFields: readonly OptionalPublisherExportField[],
): string {
  return JSON.stringify(filterPublisherLocalExportFields(records, selectedOptionalFields), null, 2);
}

/**
 * Build an exporter that only includes the user-selected optional fields.
 * `publisher_id`, `confidential_id` and `version` are always included.
 */
export function createPublisherLocalExporter(
  selectedOptionalFields: readonly OptionalPublisherExportField[],
): () => Promise<Blob> {
  return async () =>
    new Blob(
      [
        buildPublisherLocalExport(
          await loadPublisherLocalRecordsForExport(),
          selectedOptionalFields,
        ),
      ],
      { type: "text/plain" },
    );
}

/**
 * One-shot read of every on-device record, normalized so exports carry only
 * schema fields, canonical phone numbers, and complete version metadata
 * regardless of how they were stored.
 */
export async function loadPublisherLocalRecordsForExport(): Promise<PublisherLocal[]> {
  const docs = await rxdb.publisher.find().exec();
  return docs.map((doc) => normalizePublisherLocal(doc.toJSON() as PublisherLocal));
}

export function generateExportFilename(now = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  const date = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const time = `${pad(now.getHours())}-${pad(now.getMinutes())}-${pad(now.getSeconds())}`;
  return `publisher-local-${date}-${time}.publishers`;
}

export function generateCsvFilename(now = new Date()): string {
  return generateExportFilename(now).replace(/\.publishers$/, ".csv");
}

export interface PublisherLocalCsvNameLookup {
  id?: string;
  name: string;
}

export interface PublisherLocalCsvOptions {
  /** publisher_id → display name, resolved by the caller from the publisher collection. */
  publisherNames?: ReadonlyMap<string, string>;
  suburbs?: readonly PublisherLocalCsvNameLookup[];
  streets?: readonly PublisherLocalCsvNameLookup[];
}

const CSV_FIELD_HEADERS: Record<OptionalPublisherExportField, string> = {
  phone: "Phone numbers",
  address: "Addresses",
  email: "Email addresses",
  emergency_contact: "Emergency contacts",
  photo: "Photos",
  birth_date: "Birth date",
  baptism_date: "Baptism date",
};

const CSV_UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function resolveCsvName(
  value: string | undefined,
  lookup: readonly PublisherLocalCsvNameLookup[],
): string | undefined {
  if (!value) return undefined;
  if (CSV_UUID_RE.test(value)) {
    return lookup.find((entry) => entry.id === value)?.name ?? value;
  }
  return value;
}

function formatCsvAddress(
  entry: PublisherLocalAddress,
  suburbs: readonly PublisherLocalCsvNameLookup[],
  streets: readonly PublisherLocalCsvNameLookup[],
): string {
  const numberPart =
    entry.unit_number && entry.house_number
      ? `${entry.unit_number}/${entry.house_number}`
      : entry.unit_number || entry.house_number;
  const parts = [
    numberPart,
    resolveCsvName(entry.street, streets),
    resolveCsvName(entry.suburb, suburbs),
  ].filter(Boolean);
  if (parts.length > 0) return parts.join(" ");
  return entry.coordinates && entry.coordinates.length >= 2
    ? `${entry.coordinates[1]}, ${entry.coordinates[0]}`
    : "";
}

function labeled(value: string | undefined, content: string): string {
  return value ? `${value}: ${content}` : content;
}

function formatCsvPhones(phones: PublisherLocal["phone"]): string[] {
  return (phones ?? [])
    .filter((phone) => phone.number.length > 0)
    .map((phone) => labeled(phone.label, phone.number));
}

function formatCsvAddresses(
  addresses: PublisherLocal["address"],
  suburbs: readonly PublisherLocalCsvNameLookup[],
  streets: readonly PublisherLocalCsvNameLookup[],
): string[] {
  return (addresses ?? [])
    .map((address) => ({
      label: address.label,
      content: formatCsvAddress(address, suburbs, streets),
    }))
    .filter((item) => item.content.length > 0)
    .map((item) => labeled(item.label, item.content));
}

function formatCsvEmails(emails: PublisherLocal["email"]): string[] {
  return (emails ?? [])
    .filter((email) => email.address.length > 0)
    .map((email) => labeled(email.label, email.address));
}

function formatCsvContact(
  contact: PublisherLocalEmergencyContact,
  suburbs: readonly PublisherLocalCsvNameLookup[],
  streets: readonly PublisherLocalCsvNameLookup[],
): string {
  const name = `${contact.first_name} ${contact.last_name}`.trim();
  const description = contact.relationship ? `${name} - ${contact.relationship}` : name;
  const details = [
    ...formatCsvPhones(contact.phone),
    ...formatCsvEmails(contact.email),
    ...formatCsvAddresses(contact.address, suburbs, streets),
  ];
  if (details.length === 0) return description || "Emergency contact";
  return description ? `${description} — ${details.join(" • ")}` : details.join(" • ");
}

function formatCsvField(
  field: OptionalPublisherExportField,
  record: PublisherLocal,
  options: PublisherLocalCsvOptions,
): string {
  const suburbs = options.suburbs ?? [];
  const streets = options.streets ?? [];
  switch (field) {
    case "phone":
      return formatCsvPhones(record.phone).join("; ");
    case "address":
      return formatCsvAddresses(record.address, suburbs, streets).join("; ");
    case "email":
      return formatCsvEmails(record.email).join("; ");
    case "emergency_contact":
      return (record.emergency_contact ?? [])
        .map((contact) => formatCsvContact(contact, suburbs, streets))
        .join("; ");
    case "photo":
      return (record.photo ?? []).map((photo) => photo.label || "Photo").join("; ");
    case "birth_date":
      return record.birth_date?.value ?? "";
    case "baptism_date":
      return record.baptism_date?.value ?? "";
  }
}

const CSV_FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;
const CSV_NUMERIC_VALUE_RE = /^[+-]?\d/;

function escapeCsvCell(value: string): string {
  // Neutralize spreadsheet formula injection: Excel/Sheets evaluate cells
  // starting with =, +, -, or @. Numeric-looking values (e.g. "+61 …" phone
  // numbers) are left alone so they still display correctly.
  const sanitized =
    CSV_FORMULA_PREFIX_RE.test(value) && !CSV_NUMERIC_VALUE_RE.test(value) ? `'${value}` : value;
  return /[",\n\r]/.test(sanitized) ? `"${sanitized.replace(/"/g, '""')}"` : sanitized;
}

/**
 * Flattens publisher-local records into a spreadsheet-friendly CSV — one row
 * per publisher, one column per selected detail field. Multi-value fields are
 * joined with "; "; photo binary data is never exported (labels only).
 */
export function buildPublisherLocalCsv(
  records: PublisherLocal[],
  selectedOptionalFields: readonly OptionalPublisherExportField[],
  options: PublisherLocalCsvOptions = {},
): string {
  const selected = new Set(selectedOptionalFields);
  const fields = OPTIONAL_PUBLISHER_EXPORT_FIELDS.filter((field) => selected.has(field));
  const header = ["publisher_id", "name", ...fields.map((field) => CSV_FIELD_HEADERS[field])];
  const rows = records.map((record) => [
    record.publisher_id,
    options.publisherNames?.get(record.publisher_id) ?? record.publisher_id,
    ...fields.map((field) => formatCsvField(field, record, options)),
  ]);
  return `${[header, ...rows].map((row) => row.map(escapeCsvCell).join(",")).join("\n")}\n`;
}

function emptyVersion(): Version {
  return { created_by: "", updated_by: "", created_at: 0, updated_at: 0 };
}

function updatedAt(item: { version?: Version; updated_at?: number }): number {
  return item.version?.updated_at ?? item.updated_at ?? 0;
}

/**
 * Normalizes a record from an external source (file import / data share).
 * Older exports store dates as plain strings and items may lack version
 * metadata — those get an epoch version so they only win when no versioned
 * value exists locally.
 */
export function normalizePublisherLocal(doc: PublisherLocal): PublisherLocal {
  const dated = (value: unknown): PublisherLocal["birth_date"] => {
    if (typeof value === "string") {
      return value ? { value, version: emptyVersion() } : undefined;
    }
    if (value && typeof value === "object" && "value" in value) {
      const v = value as { value?: string; version?: Version };
      return v.value ? { value: v.value, version: v.version ?? emptyVersion() } : undefined;
    }
    return undefined;
  };
  // Import files are user-supplied — fields may be missing or malformed, so
  // non-array lists, entries without a usable id, and duplicate ids (last one
  // wins, matching the per-id merge) are dropped rather than crashing or
  // persisting inconsistent data.
  const dedupById = <T extends { id: string }>(list: T[]): T[] => [
    ...new Map(list.map((item) => [item.id, item])).values(),
  ];
  const items = <T extends { id: string; version?: Version }>(list: T[] | undefined) =>
    Array.isArray(list)
      ? dedupById(
          list
            .filter(
              (item) => typeof item === "object" && item !== null && typeof item.id === "string",
            )
            .map((item) => ({ ...item, version: item.version ?? emptyVersion() }) as T),
        )
      : undefined;
  const photos = (list: PublisherLocal["photo"] | undefined) =>
    Array.isArray(list)
      ? dedupById(
          list
            .filter(
              (item) => typeof item === "object" && item !== null && typeof item.id === "string",
            )
            .map((item) => ({
              ...item,
              created_by: item.created_by ?? "",
              updated_by: item.updated_by ?? "",
              created_at: item.created_at ?? 0,
              updated_at: item.updated_at ?? 0,
            })),
        )
      : undefined;

  // Source files store whatever was typed — normalize phone numbers to the
  // canonical format so display, merge equality, and re-exports agree.
  const phoneItems = (list: PublisherLocal["phone"] | undefined) =>
    items(list)?.map((item) => ({ ...item, number: formatPhoneNumber(item.number) }));

  return {
    publisher_id: doc.publisher_id,
    confidential_id: doc.confidential_id ?? "",
    phone: phoneItems(doc.phone),
    address: items(doc.address),
    email: items(doc.email),
    emergency_contact: Array.isArray(doc.emergency_contact)
      ? dedupById(
          doc.emergency_contact
            .filter(
              (contact) =>
                typeof contact === "object" && contact !== null && typeof contact.id === "string",
            )
            .map(
              (contact) =>
                ({
                  id: contact.id,
                  first_name: contact.first_name ?? "",
                  last_name: contact.last_name ?? "",
                  relationship: contact.relationship ?? "",
                  email: items(contact.email),
                  phone: phoneItems(contact.phone) ?? [],
                  address: items(contact.address),
                  version: contact.version ?? emptyVersion(),
                }) as NonNullable<PublisherLocal["emergency_contact"]>[number],
            ),
        )
      : undefined,
    photo: photos(doc.photo),
    birth_date: dated(doc.birth_date),
    baptism_date: dated(doc.baptism_date),
    version: doc.version ?? emptyVersion(),
  };
}

/**
 * Merges array items by id — the item with the newer `updated_at` wins.
 * Items only present on one side are kept.
 */
function mergeItems<T extends { id: string; version?: Version; updated_at?: number }>(
  existing: T[] | undefined,
  incoming: T[] | undefined,
): T[] {
  if (!incoming) return existing ?? [];
  const merged = new Map((existing ?? []).map((item) => [item.id, item]));
  for (const item of incoming) {
    const current = merged.get(item.id);
    if (!current || updatedAt(item) >= updatedAt(current)) merged.set(item.id, item);
  }
  return [...merged.values()];
}

/**
 * Emergency contacts merge deeper than other arrays: when the same contact id
 * exists on both sides, scalar fields go to the newer contact while nested
 * phone/email/address lists merge per-item so additions from both sides are
 * kept.
 */
function mergeContacts(
  existing: PublisherLocal["emergency_contact"],
  incoming: PublisherLocal["emergency_contact"],
): PublisherLocal["emergency_contact"] {
  if (!incoming) return existing;
  const merged = new Map((existing ?? []).map((contact) => [contact.id, contact]));
  for (const contact of incoming) {
    const current = merged.get(contact.id);
    if (!current) {
      merged.set(contact.id, contact);
      continue;
    }
    const newer = updatedAt(contact) >= updatedAt(current) ? contact : current;
    merged.set(contact.id, {
      ...newer,
      email: mergeItems(current.email, contact.email),
      phone: mergeItems(current.phone, contact.phone),
      address: mergeItems(current.address, contact.address),
    });
  }
  return [...merged.values()];
}

function mergeDatedValue(
  existing: PublisherLocal["birth_date"],
  incoming: PublisherLocal["birth_date"],
): PublisherLocal["birth_date"] {
  if (!existing?.value) return incoming?.value ? incoming : undefined;
  if (!incoming?.value) return existing;
  return updatedAt(incoming) >= updatedAt(existing) ? incoming : existing;
}

/**
 * Document audit: `created_*` comes from whichever doc was created first,
 * `updated_*` from whichever was modified most recently.
 */
function mergeDocVersion(existing: Version, incoming: Version): Version {
  const creator = existing.created_at <= incoming.created_at ? existing : incoming;
  const updater = existing.updated_at >= incoming.updated_at ? existing : incoming;
  return {
    created_by: creator.created_by,
    created_at: creator.created_at,
    updated_by: updater.updated_by,
    updated_at: updater.updated_at,
  };
}

export function mergePublisherLocal(
  existing: PublisherLocal,
  incoming: PublisherLocal,
): PublisherLocal {
  return {
    publisher_id: existing.publisher_id,
    confidential_id: (existing.confidential_id || incoming.confidential_id) ?? "",
    phone: mergeItems(existing.phone, incoming.phone),
    address: mergeItems(existing.address, incoming.address),
    email: mergeItems(existing.email, incoming.email),
    emergency_contact: mergeContacts(existing.emergency_contact, incoming.emergency_contact),
    photo: mergeItems(existing.photo, incoming.photo),
    birth_date: mergeDatedValue(existing.birth_date, incoming.birth_date),
    baptism_date: mergeDatedValue(existing.baptism_date, incoming.baptism_date),
    version: mergeDocVersion(existing.version, incoming.version),
  };
}

function isPhoneEqual(
  a: NonNullable<PublisherLocal["phone"]>[number],
  b: NonNullable<PublisherLocal["phone"]>[number],
): boolean {
  return a.number === b.number && a.label === b.label;
}

function isCoordinatesEqual(a: number[] | undefined, b: number[] | undefined): boolean {
  if (!a && !b) return true;
  if (!a || !b || a.length !== b.length) return false;
  return a.every((v, i) => v === b[i]);
}

function isAddressEqual(
  a: NonNullable<PublisherLocal["address"]>[number],
  b: NonNullable<PublisherLocal["address"]>[number],
): boolean {
  return (
    a.label === b.label &&
    (a.unit_number ?? "") === (b.unit_number ?? "") &&
    (a.house_number ?? "") === (b.house_number ?? "") &&
    (a.street ?? "") === (b.street ?? "") &&
    (a.suburb ?? "") === (b.suburb ?? "") &&
    isCoordinatesEqual(a.coordinates, b.coordinates)
  );
}

function isEmailEqual(
  a: NonNullable<PublisherLocal["email"]>[number],
  b: NonNullable<PublisherLocal["email"]>[number],
): boolean {
  return a.address === b.address && a.label === b.label;
}

function isPhotoEqual(
  a: NonNullable<PublisherLocal["photo"]>[number],
  b: NonNullable<PublisherLocal["photo"]>[number],
): boolean {
  return a.data === b.data && a.label === b.label && a.mime_type === b.mime_type;
}

/**
 * Normalizes records into a publisher_id → record map so lookups and diffs
 * can share a single normalization pass.
 */
export function normalizedPublisherLocalMap(docs: PublisherLocal[]): Map<string, PublisherLocal> {
  return new Map(docs.map((doc) => [doc.publisher_id, normalizePublisherLocal(doc)]));
}

export type PublisherLocalImportAction = "add" | "update" | "remove";

type PublisherLocalDateField = "birth_date" | "baptism_date";
type PublisherLocalRootDetailField = "phone" | "address" | "email" | "photo";
type PublisherLocalNestedDetailField = "phone" | "address" | "email";
type PublisherLocalContainerField = PublisherLocalRootDetailField | "emergency_contact";

type PublisherLocalAnyDetailItem =
  | PublisherLocalPhone
  | PublisherLocalAddress
  | PublisherLocalEmail
  | PublisherLocalPhoto;

interface PublisherLocalImportChangeBase {
  key: string;
  publisher_id: string;
  action: PublisherLocalImportAction;
}

type PublisherLocalRootDetailImportChange = PublisherLocalImportChangeBase &
  (
    | { type: "detail"; field: "phone"; item: PublisherLocalPhone }
    | { type: "detail"; field: "address"; item: PublisherLocalAddress }
    | { type: "detail"; field: "email"; item: PublisherLocalEmail }
    | { type: "detail"; field: "photo"; item: PublisherLocalPhoto }
  );

type PublisherLocalNestedDetailImportChange = PublisherLocalImportChangeBase &
  (
    | {
        type: "contact_detail";
        contact_id: string;
        field: "phone";
        item: PublisherLocalPhone;
      }
    | {
        type: "contact_detail";
        contact_id: string;
        field: "address";
        item: PublisherLocalAddress;
      }
    | {
        type: "contact_detail";
        contact_id: string;
        field: "email";
        item: PublisherLocalEmail;
      }
  );

export type PublisherLocalImportChange =
  | (PublisherLocalImportChangeBase & {
      type: "date";
      field: PublisherLocalDateField;
      value: NonNullable<PublisherLocal["birth_date"]>;
    })
  | PublisherLocalRootDetailImportChange
  | (PublisherLocalImportChangeBase & {
      type: "contact";
      contact: PublisherLocalEmergencyContact;
    })
  | PublisherLocalNestedDetailImportChange;

export interface PublisherLocalImportPlan {
  publisher_id: string;
  existing: PublisherLocal | undefined;
  incoming: PublisherLocal;
  changes: PublisherLocalImportChange[];
}

export interface PublisherLocalImportOptions {
  excludedChangeKeys?: ReadonlySet<string>;
}

export function isPublisherLocalImportChangeSelected(
  change: PublisherLocalImportChange,
  options: PublisherLocalImportOptions = {},
): boolean {
  return !options.excludedChangeKeys?.has(change.key);
}

function importChangeKey(publisherId: string, ...parts: string[]): string {
  return [publisherId, ...parts].join(":");
}

function isDetailItemEqual(
  field: PublisherLocalRootDetailField | PublisherLocalNestedDetailField,
  a: PublisherLocalAnyDetailItem,
  b: PublisherLocalAnyDetailItem,
): boolean {
  switch (field) {
    case "phone":
      return isPhoneEqual(a as PublisherLocalPhone, b as PublisherLocalPhone);
    case "address":
      return isAddressEqual(a as PublisherLocalAddress, b as PublisherLocalAddress);
    case "email":
      return isEmailEqual(a as PublisherLocalEmail, b as PublisherLocalEmail);
    case "photo":
      return isPhotoEqual(a as PublisherLocalPhoto, b as PublisherLocalPhoto);
  }
}

interface ItemComparison<T> {
  action: PublisherLocalImportAction;
  item: T;
}

function compareItems<T extends { id: string; version?: Version; updated_at?: number }>(
  existing: T[] | undefined,
  incoming: T[] | undefined,
  isEqual: (a: T, b: T) => boolean,
): ItemComparison<T>[] {
  if (incoming === undefined) return [];
  const existingItems = existing ?? [];
  const existingById = new Map(existingItems.map((item) => [item.id, item]));
  const incomingById = new Map(incoming.map((item) => [item.id, item]));
  const changes: ItemComparison<T>[] = [];

  for (const item of incoming) {
    const previous = existingById.get(item.id);
    if (!previous) {
      changes.push({ action: "add", item });
    } else if (!isEqual(previous, item) && updatedAt(item) >= updatedAt(previous)) {
      changes.push({ action: "update", item });
    }
  }

  for (const item of existingItems) {
    if (!incomingById.has(item.id)) {
      changes.push({ action: "remove", item });
    }
  }
  return changes;
}

function compareDetailItems(
  field: PublisherLocalRootDetailField | PublisherLocalNestedDetailField,
  existing: PublisherLocalAnyDetailItem[] | undefined,
  incoming: PublisherLocalAnyDetailItem[] | undefined,
): ItemComparison<PublisherLocalAnyDetailItem>[] {
  return compareItems(existing, incoming, (a, b) => isDetailItemEqual(field, a, b));
}

function rootDetailChanges(
  publisherId: string,
  field: PublisherLocalRootDetailField,
  existing: PublisherLocalAnyDetailItem[] | undefined,
  incoming: PublisherLocalAnyDetailItem[] | undefined,
): PublisherLocalImportChange[] {
  return compareDetailItems(field, existing, incoming).map(
    ({ action, item }): PublisherLocalImportChange => {
      const base = {
        key: importChangeKey(publisherId, field, item.id),
        publisher_id: publisherId,
        action,
      };
      switch (field) {
        case "phone":
          return { ...base, type: "detail", field, item: item as PublisherLocalPhone };
        case "address":
          return { ...base, type: "detail", field, item: item as PublisherLocalAddress };
        case "email":
          return { ...base, type: "detail", field, item: item as PublisherLocalEmail };
        case "photo":
          return { ...base, type: "detail", field, item: item as PublisherLocalPhoto };
      }
    },
  );
}

function nestedDetailChanges(
  publisherId: string,
  contactId: string,
  field: PublisherLocalNestedDetailField,
  existing: PublisherLocalAnyDetailItem[] | undefined,
  incoming: PublisherLocalAnyDetailItem[] | undefined,
): PublisherLocalImportChange[] {
  return compareDetailItems(field, existing, incoming).map(
    ({ action, item }): PublisherLocalImportChange => {
      const base = {
        key: importChangeKey(publisherId, "emergency_contact", contactId, field, item.id),
        publisher_id: publisherId,
        action,
        contact_id: contactId,
      };
      switch (field) {
        case "phone":
          return { ...base, type: "contact_detail", field, item: item as PublisherLocalPhone };
        case "address":
          return { ...base, type: "contact_detail", field, item: item as PublisherLocalAddress };
        case "email":
          return { ...base, type: "contact_detail", field, item: item as PublisherLocalEmail };
      }
    },
  );
}

function isEmergencyContactScalarEqual(
  a: PublisherLocalEmergencyContact,
  b: PublisherLocalEmergencyContact,
): boolean {
  return (
    a.first_name === b.first_name &&
    a.last_name === b.last_name &&
    a.relationship === b.relationship
  );
}

interface IncomingPublisherSnapshot {
  record: PublisherLocal;
  fieldsPresent: Record<PublisherLocalContainerField, boolean>;
  datesPresent: Record<PublisherLocalDateField, boolean>;
}

function presentPublisherLocalFields(
  record: PublisherLocal,
): Record<PublisherLocalContainerField, boolean> {
  return {
    phone: record.phone !== undefined,
    address: record.address !== undefined,
    email: record.email !== undefined,
    emergency_contact: record.emergency_contact !== undefined,
    photo: record.photo !== undefined,
  };
}

function presentPublisherLocalDateFields(
  record: PublisherLocal,
): Record<PublisherLocalDateField, boolean> {
  const values = record as unknown as Record<string, unknown>;
  return {
    birth_date: values.birth_date !== undefined,
    baptism_date: values.baptism_date !== undefined,
  };
}

function canonicalIncomingPublisherMap(
  records: PublisherLocal[],
): Map<string, IncomingPublisherSnapshot> {
  const snapshots = new Map<string, IncomingPublisherSnapshot>();
  validatePublisherLocalImportRecords(records);
  for (const raw of records) {
    const incoming = normalizePublisherLocal(raw);
    const present = presentPublisherLocalFields(incoming);
    const datesPresent = presentPublisherLocalDateFields(raw);
    const current = snapshots.get(incoming.publisher_id);
    if (!current) {
      snapshots.set(incoming.publisher_id, {
        record: incoming,
        fieldsPresent: present,
        datesPresent,
      });
      continue;
    }
    snapshots.set(incoming.publisher_id, {
      record: mergePublisherLocal(current.record, incoming),
      fieldsPresent: {
        phone: current.fieldsPresent.phone || present.phone,
        address: current.fieldsPresent.address || present.address,
        email: current.fieldsPresent.email || present.email,
        emergency_contact: current.fieldsPresent.emergency_contact || present.emergency_contact,
        photo: current.fieldsPresent.photo || present.photo,
      },
      datesPresent: {
        birth_date: current.datesPresent.birth_date || datesPresent.birth_date,
        baptism_date: current.datesPresent.baptism_date || datesPresent.baptism_date,
      },
    });
  }
  return snapshots;
}

function planDateChange(
  before: PublisherLocal | undefined,
  incoming: PublisherLocal,
  field: PublisherLocalDateField,
  datePresent: boolean,
): PublisherLocalImportChange | null {
  const incomingValue = incoming[field];
  const existingValue = before?.[field];
  if (incomingValue?.value) {
    if (incomingValue.value === existingValue?.value) return null;
    if (existingValue?.value && updatedAt(incomingValue) < updatedAt(existingValue)) return null;
    return {
      key: importChangeKey(incoming.publisher_id, field),
      publisher_id: incoming.publisher_id,
      action: existingValue?.value ? "update" : "add",
      type: "date",
      field,
      value: incomingValue,
    };
  }
  if (!datePresent || !existingValue?.value) return null;
  return {
    key: importChangeKey(incoming.publisher_id, field),
    publisher_id: incoming.publisher_id,
    action: "remove",
    type: "date",
    field,
    value: existingValue,
  };
}

function planEmergencyContactChanges(
  before: PublisherLocal | undefined,
  incoming: PublisherLocal,
): PublisherLocalImportChange[] {
  const incomingContacts = incoming.emergency_contact;
  if (incomingContacts === undefined) return [];
  const beforeContacts = before?.emergency_contact ?? [];
  const beforeById = new Map(beforeContacts.map((contact) => [contact.id, contact]));
  const incomingById = new Map(incomingContacts.map((contact) => [contact.id, contact]));
  const changes: PublisherLocalImportChange[] = [];

  for (const contact of incomingContacts) {
    const previous = beforeById.get(contact.id);
    if (!previous) {
      changes.push({
        key: importChangeKey(incoming.publisher_id, "emergency_contact", contact.id),
        publisher_id: incoming.publisher_id,
        action: "add",
        type: "contact",
        contact,
      });
      continue;
    }

    if (
      !isEmergencyContactScalarEqual(previous, contact) &&
      updatedAt(contact) >= updatedAt(previous)
    ) {
      changes.push({
        key: importChangeKey(incoming.publisher_id, "emergency_contact", contact.id),
        publisher_id: incoming.publisher_id,
        action: "update",
        type: "contact",
        contact,
      });
    }

    for (const field of ["phone", "email", "address"] as const) {
      changes.push(
        ...nestedDetailChanges(
          incoming.publisher_id,
          contact.id,
          field,
          previous[field] as PublisherLocalAnyDetailItem[] | undefined,
          contact[field] as PublisherLocalAnyDetailItem[] | undefined,
        ),
      );
    }
  }

  for (const contact of beforeContacts) {
    if (!incomingById.has(contact.id)) {
      changes.push({
        key: importChangeKey(incoming.publisher_id, "emergency_contact", contact.id),
        publisher_id: incoming.publisher_id,
        action: "remove",
        type: "contact",
        contact,
      });
    }
  }
  return changes;
}

export function planPublisherLocalImport(
  existing: PublisherLocal[],
  records: PublisherLocal[],
  beforeMap: Map<string, PublisherLocal> = normalizedPublisherLocalMap(existing),
): PublisherLocalImportPlan[] {
  const incomingMap = canonicalIncomingPublisherMap(records);
  const plans: PublisherLocalImportPlan[] = [];

  for (const [publisherId, snapshot] of incomingMap) {
    const before = beforeMap.get(publisherId);
    const incoming = snapshot.record;
    const changes: PublisherLocalImportChange[] = [];

    for (const field of ["birth_date", "baptism_date"] as const) {
      const change = planDateChange(before, incoming, field, snapshot.datesPresent[field]);
      if (change) changes.push(change);
    }

    for (const field of ["address", "phone", "email", "photo"] as const) {
      if (!snapshot.fieldsPresent[field]) continue;
      changes.push(
        ...rootDetailChanges(
          publisherId,
          field,
          before?.[field] as PublisherLocalAnyDetailItem[] | undefined,
          incoming[field] as PublisherLocalAnyDetailItem[] | undefined,
        ),
      );
    }

    if (snapshot.fieldsPresent.emergency_contact) {
      changes.push(...planEmergencyContactChanges(before, incoming));
    }

    plans.push({ publisher_id: publisherId, existing: before, incoming, changes });
  }
  return plans;
}

export function diffPublisherLocalRecords(
  existing: PublisherLocal[],
  records: PublisherLocal[],
  beforeMap: Map<string, PublisherLocal> = normalizedPublisherLocalMap(existing),
): PublisherLocalImportChange[] {
  return planPublisherLocalImport(existing, records, beforeMap).flatMap((plan) => plan.changes);
}

function upsertOrRemoveItem<T extends { id: string }>(
  items: T[],
  item: T,
  action: PublisherLocalImportAction,
): T[] {
  const index = items.findIndex((current) => current.id === item.id);
  if (action === "remove") {
    return index >= 0 ? items.filter((current) => current.id !== item.id) : items;
  }
  if (index >= 0) {
    const next = [...items];
    next[index] = item;
    return next;
  }
  return [...items, item];
}

function applyDetailChange(
  record: PublisherLocal,
  change: Extract<PublisherLocalImportChange, { type: "detail" }>,
): PublisherLocal {
  const items = [...((record[change.field] ?? []) as unknown[])] as { id: string }[];
  const next = upsertOrRemoveItem(items, change.item as { id: string }, change.action);
  return { ...record, [change.field]: next } as PublisherLocal;
}

function applyContactChange(
  record: PublisherLocal,
  change: Extract<PublisherLocalImportChange, { type: "contact" }>,
): PublisherLocal {
  const contacts = [...(record.emergency_contact ?? [])];
  const index = contacts.findIndex((contact) => contact.id === change.contact.id);
  if (change.action === "remove") {
    return {
      ...record,
      emergency_contact: contacts.filter((contact) => contact.id !== change.contact.id),
    };
  }
  if (change.action === "add" || index < 0) {
    return {
      ...record,
      emergency_contact:
        index >= 0
          ? contacts.map((contact) => (contact.id === change.contact.id ? change.contact : contact))
          : [...contacts, change.contact],
    };
  }
  const current = contacts[index];
  if (!current) return record;
  const next = [...contacts];
  next[index] = {
    ...current,
    first_name: change.contact.first_name,
    last_name: change.contact.last_name,
    relationship: change.contact.relationship,
    version: change.contact.version,
  };
  return { ...record, emergency_contact: next };
}

function applyContactDetailChange(
  record: PublisherLocal,
  change: Extract<PublisherLocalImportChange, { type: "contact_detail" }>,
): PublisherLocal {
  const contacts = [...(record.emergency_contact ?? [])];
  const index = contacts.findIndex((contact) => contact.id === change.contact_id);
  const contact = contacts[index];
  if (!contact) return record;
  const items = [...((contact[change.field] ?? []) as unknown[])] as { id: string }[];
  const nextItems = upsertOrRemoveItem(items, change.item as { id: string }, change.action);
  const nextContacts = [...contacts];
  nextContacts[index] = { ...contact, [change.field]: nextItems };
  return { ...record, emergency_contact: nextContacts };
}

function isItemAuditMetadataEqual(
  a: {
    version?: Version;
    created_by?: string;
    updated_by?: string;
    created_at?: number;
    updated_at?: number;
  },
  b: {
    version?: Version;
    created_by?: string;
    updated_by?: string;
    created_at?: number;
    updated_at?: number;
  },
): boolean {
  if (a.version || b.version) {
    return Boolean(a.version && b.version && isVersionEqual(a.version, b.version));
  }
  return (
    a.created_by === b.created_by &&
    a.updated_by === b.updated_by &&
    a.created_at === b.created_at &&
    a.updated_at === b.updated_at
  );
}

function mergeUnchangedItems<
  T extends {
    id: string;
    version?: Version;
    created_by?: string;
    updated_by?: string;
    created_at?: number;
    updated_at?: number;
  },
>(
  existing: T[] | undefined,
  incoming: T[] | undefined,
  isEqual: (a: T, b: T) => boolean,
): T[] | undefined {
  if (!existing || !incoming) return existing;
  const incomingById = new Map(incoming.map((item) => [item.id, item]));
  let changed = false;
  const merged = existing.map((item) => {
    const incomingItem = incomingById.get(item.id);
    if (
      incomingItem &&
      isEqual(item, incomingItem) &&
      updatedAt(incomingItem) >= updatedAt(item) &&
      !isItemAuditMetadataEqual(item, incomingItem)
    ) {
      changed = true;
      return incomingItem;
    }
    return item;
  });
  return changed ? merged : existing;
}

function mergeUnchangedDetailItems(
  field: PublisherLocalRootDetailField | PublisherLocalNestedDetailField,
  existing: PublisherLocalAnyDetailItem[] | undefined,
  incoming: PublisherLocalAnyDetailItem[] | undefined,
): PublisherLocalAnyDetailItem[] | undefined {
  return mergeUnchangedItems(existing, incoming, (a, b) => isDetailItemEqual(field, a, b));
}

function mergeUnchangedDateMetadata(
  existing: PublisherLocal["birth_date"],
  incoming: PublisherLocal["birth_date"],
): PublisherLocal["birth_date"] {
  if (!existing?.value || !incoming?.value || existing.value !== incoming.value) {
    return existing;
  }
  return updatedAt(incoming) >= updatedAt(existing) ? incoming : existing;
}

function mergeUnchangedContactMetadata(
  existing: PublisherLocal["emergency_contact"],
  incoming: PublisherLocal["emergency_contact"],
): PublisherLocal["emergency_contact"] {
  if (!existing || !incoming) return existing;
  const incomingById = new Map(incoming.map((contact) => [contact.id, contact]));
  let listChanged = false;
  const merged = existing.map((contact) => {
    const incomingContact = incomingById.get(contact.id);
    if (!incomingContact) return contact;
    let next = contact;
    for (const field of ["phone", "email", "address"] as const) {
      const mergedItems = mergeUnchangedDetailItems(
        field,
        contact[field] as PublisherLocalAnyDetailItem[] | undefined,
        incomingContact[field] as PublisherLocalAnyDetailItem[] | undefined,
      );
      if (mergedItems !== contact[field]) {
        if (next === contact) next = { ...contact };
        (next as Record<string, unknown>)[field] = mergedItems;
      }
    }
    if (
      isEmergencyContactScalarEqual(contact, incomingContact) &&
      updatedAt(incomingContact) >= updatedAt(contact) &&
      !isVersionEqual(contact.version, incomingContact.version)
    ) {
      if (next === contact) next = { ...contact };
      next.version = incomingContact.version;
    }
    if (next !== contact) listChanged = true;
    return next;
  });
  return listChanged ? merged : existing;
}

function mergeUnchangedPublisherLocalMetadata(
  existing: PublisherLocal,
  incoming: PublisherLocal,
): PublisherLocal {
  return {
    ...existing,
    confidential_id: existing.confidential_id || incoming.confidential_id || "",
    phone: mergeUnchangedDetailItems(
      "phone",
      existing.phone as PublisherLocalAnyDetailItem[] | undefined,
      incoming.phone as PublisherLocalAnyDetailItem[] | undefined,
    ) as PublisherLocal["phone"],
    address: mergeUnchangedDetailItems(
      "address",
      existing.address as PublisherLocalAnyDetailItem[] | undefined,
      incoming.address as PublisherLocalAnyDetailItem[] | undefined,
    ) as PublisherLocal["address"],
    email: mergeUnchangedDetailItems(
      "email",
      existing.email as PublisherLocalAnyDetailItem[] | undefined,
      incoming.email as PublisherLocalAnyDetailItem[] | undefined,
    ) as PublisherLocal["email"],
    emergency_contact: mergeUnchangedContactMetadata(
      existing.emergency_contact,
      incoming.emergency_contact,
    ),
    photo: mergeUnchangedDetailItems(
      "photo",
      existing.photo as PublisherLocalAnyDetailItem[] | undefined,
      incoming.photo as PublisherLocalAnyDetailItem[] | undefined,
    ) as PublisherLocal["photo"],
    birth_date: mergeUnchangedDateMetadata(existing.birth_date, incoming.birth_date),
    baptism_date: mergeUnchangedDateMetadata(existing.baptism_date, incoming.baptism_date),
    version: mergeDocVersion(existing.version, incoming.version),
  };
}

function applyPublisherLocalImportChanges(
  existing: PublisherLocal | undefined,
  incoming: PublisherLocal,
  changes: PublisherLocalImportChange[],
): PublisherLocal {
  let next: PublisherLocal = existing
    ? mergeUnchangedPublisherLocalMetadata(existing, incoming)
    : {
        publisher_id: incoming.publisher_id,
        confidential_id: incoming.confidential_id ?? "",
        version: incoming.version,
      };

  for (const change of changes) {
    switch (change.type) {
      case "date":
        next = { ...next, [change.field]: change.action === "remove" ? undefined : change.value };
        break;
      case "detail":
        next = applyDetailChange(next, change);
        break;
      case "contact":
        next = applyContactChange(next, change);
        break;
      case "contact_detail":
        next = applyContactDetailChange(next, change);
        break;
    }
  }

  if (existing) {
    next.confidential_id = existing.confidential_id || incoming.confidential_id || "";
    next.version = mergeDocVersion(existing.version, incoming.version);
  }
  return next;
}

function hasPublisherLocalDetails(record: PublisherLocal): boolean {
  return Boolean(
    record.phone?.length ||
    record.address?.length ||
    record.email?.length ||
    record.emergency_contact?.length ||
    record.photo?.length ||
    record.birth_date?.value ||
    record.baptism_date?.value,
  );
}

function isVersionEqual(a: Version, b: Version): boolean {
  return (
    a.created_by === b.created_by &&
    a.updated_by === b.updated_by &&
    a.created_at === b.created_at &&
    a.updated_at === b.updated_at
  );
}

function hasPublisherLocalMetadataChanged(
  existing: PublisherLocal,
  merged: PublisherLocal,
): boolean {
  return (
    existing.confidential_id !== merged.confidential_id ||
    existing.phone !== merged.phone ||
    existing.address !== merged.address ||
    existing.email !== merged.email ||
    existing.emergency_contact !== merged.emergency_contact ||
    existing.photo !== merged.photo ||
    existing.birth_date !== merged.birth_date ||
    existing.baptism_date !== merged.baptism_date ||
    !isVersionEqual(existing.version, merged.version)
  );
}

export function parsePublisherLocalRecords(text: string): PublisherLocal[] {
  const parsed: unknown = JSON.parse(text);
  const list = Array.isArray(parsed)
    ? parsed
    : parsed &&
        typeof parsed === "object" &&
        "type" in parsed &&
        parsed.type === "publisher-local" &&
        "data" in parsed &&
        Array.isArray(parsed.data)
      ? (parsed.data as unknown[])
      : null;
  if (!list) {
    throw new Error("Invalid file format: expected publisher-local data");
  }
  if (!list.every(isPublisherLocalRecord)) {
    throw new Error("Invalid file format: record is missing a publisher_id");
  }
  validatePublisherLocalImportRecords(list);
  return list;
}

/**
 * Reconciles records into the local collection. Additions and updates are
 * applied unless excluded; removals are applied only when explicitly included.
 * Conflicting additions/updates still resolve to the most recently updated
 * (`updated_at`) value, and locally-only publisher records are left untouched.
 */
export async function importPublisherLocalRecords(
  records: PublisherLocal[],
  options: PublisherLocalImportOptions = {},
): Promise<PublisherLocalImportChange[]> {
  const existingDocs = await rxdb.publisher.find().exec();
  const existingList = existingDocs.map((doc) =>
    normalizePublisherLocal(doc.toJSON() as PublisherLocal),
  );
  const existingMap = new Map(existingList.map((doc) => [doc.publisher_id, doc]));
  const plans = planPublisherLocalImport(existingList, records, existingMap);
  const applied: PublisherLocalImportChange[] = [];
  const inserts: PublisherLocal[] = [];

  for (const plan of plans) {
    const selected = plan.changes.filter((change) =>
      isPublisherLocalImportChangeSelected(change, options),
    );

    if (plan.existing) {
      if (selected.length === 0) {
        const metadata = mergeUnchangedPublisherLocalMetadata(plan.existing, plan.incoming);
        if (hasPublisherLocalMetadataChanged(plan.existing, metadata)) {
          await rxdb.publisher.upsert(metadata);
        }
        continue;
      }
      const merged = applyPublisherLocalImportChanges(plan.existing, plan.incoming, selected);
      await rxdb.publisher.upsert(merged);
      applied.push(...selected);
      continue;
    }

    if (selected.length > 0) {
      inserts.push(applyPublisherLocalImportChanges(undefined, plan.incoming, selected));
      applied.push(...selected);
    } else if (!hasPublisherLocalDetails(plan.incoming)) {
      inserts.push(plan.incoming);
    }
  }

  if (inserts.length > 0) {
    const result = await rxdb.publisher.bulkInsert(inserts);
    if (result.error.length > 0) {
      throw new Error(`Failed to import ${result.error.length} publisher record(s)`);
    }
  }
  return applied;
}

export async function importPublisherLocalData(file: File): Promise<PublisherLocalImportChange[]> {
  const text = await file.text();
  const data = parsePublisherLocalRecords(text);
  return importPublisherLocalRecords(data);
}
