import type {
  PublisherLocal,
  Version,
} from "../../../feature/publisher-local/schemas/publisher-local.js";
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

/**
 * Reduces records to the always-included identity fields plus the selected
 * optional details. Selected fields that a record lacks are written
 * explicitly (empty array / empty date) so receivers that support removals
 * treat them as authoritative; unselected fields are omitted entirely so
 * every receiver leaves its existing data for them untouched.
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

/**
 * Build an exporter that only includes the user-selected optional fields.
 * `publisher_id`, `confidential_id` and `version` are always included.
 */
export function createPublisherLocalExporter(
  selectedOptionalFields: readonly OptionalPublisherExportField[],
): () => Promise<Blob> {
  return async () => {
    const records = await loadPublisherLocalRecordsForExport();
    const json = JSON.stringify(
      filterPublisherLocalExportFields(records, selectedOptionalFields),
      null,
      2,
    );
    return new Blob([json], { type: "application/json" });
  };
}

/**
 * One-shot read of every on-device record, normalized so exports carry only
 * schema fields and complete version metadata regardless of how they were
 * stored (rxdb documents carry internal fields that must not go on the wire).
 */
export async function loadPublisherLocalRecordsForExport(): Promise<PublisherLocal[]> {
  const docs = await rxdb.publisher.find().exec();
  return docs.map((doc) => normalizePublisherLocal(doc.toJSON() as PublisherLocal));
}

function emptyVersion(): Version {
  return { created_by: "", updated_by: "", created_at: 0, updated_at: 0 };
}

function updatedAt(item: { version?: Version; updated_at?: number }): number {
  return item.version?.updated_at ?? item.updated_at ?? 0;
}

/**
 * Normalizes a record from an external source (file import / WebRTC share).
 * Older exports store dates as plain strings and items may lack version
 * metadata — those get an epoch version so they only win when no versioned
 * value exists locally.
 */
function normalizePublisherLocal(doc: PublisherLocal): PublisherLocal {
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
  const items = <T extends { id: string; version?: Version }>(list: T[] | undefined) =>
    list?.map((item) => ({ ...item, version: item.version ?? emptyVersion() }) as T);
  const photos = (list: PublisherLocal["photo"] | undefined) =>
    list?.map((item) => ({
      ...item,
      created_by: item.created_by ?? "",
      updated_by: item.updated_by ?? "",
      created_at: item.created_at ?? 0,
      updated_at: item.updated_at ?? 0,
    }));

  return {
    publisher_id: doc.publisher_id,
    confidential_id: doc.confidential_id ?? "",
    phone: items(doc.phone),
    address: items(doc.address),
    email: items(doc.email),
    emergency_contact: items(doc.emergency_contact)?.map(
      (contact) =>
        ({
          id: contact.id,
          first_name: contact.first_name,
          last_name: contact.last_name,
          relationship: contact.relationship,
          email: items(contact.email),
          phone: items(contact.phone) ?? [],
          address: items(contact.address),
          version: contact.version,
        }) as NonNullable<PublisherLocal["emergency_contact"]>[number],
    ),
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

export interface PublisherLocalUpdatedFields {
  publisher_id: string;
  birth_date?: string;
  baptism_date?: string;
  phone: NonNullable<PublisherLocal["phone"]>;
  address: NonNullable<PublisherLocal["address"]>;
  email: NonNullable<PublisherLocal["email"]>;
  emergency_contact: NonNullable<PublisherLocal["emergency_contact"]>;
  photo: NonNullable<PublisherLocal["photo"]>;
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

function isEmergencyContactEqual(
  a: NonNullable<PublisherLocal["emergency_contact"]>[number],
  b: NonNullable<PublisherLocal["emergency_contact"]>[number],
): boolean {
  if (
    a.first_name !== b.first_name ||
    a.last_name !== b.last_name ||
    a.relationship !== b.relationship
  ) {
    return false;
  }
  const aPhones = a.phone ?? [];
  const bPhones = b.phone ?? [];
  if (
    aPhones.length !== bPhones.length ||
    aPhones.some((p) => {
      const match = bPhones.find((bp) => bp.id === p.id);
      return !match || !isPhoneEqual(p, match);
    })
  ) {
    return false;
  }
  const aEmails = a.email ?? [];
  const bEmails = b.email ?? [];
  if (
    aEmails.length !== bEmails.length ||
    aEmails.some((e) => {
      const match = bEmails.find((be) => be.id === e.id);
      return !match || !isEmailEqual(e, match);
    })
  ) {
    return false;
  }
  const aAddresses = a.address ?? [];
  const bAddresses = b.address ?? [];
  if (
    aAddresses.length !== bAddresses.length ||
    aAddresses.some((addr) => {
      const match = bAddresses.find((ba) => ba.id === addr.id);
      return !match || !isAddressEqual(addr, match);
    })
  ) {
    return false;
  }
  return true;
}

function isPhotoEqual(
  a: NonNullable<PublisherLocal["photo"]>[number],
  b: NonNullable<PublisherLocal["photo"]>[number],
): boolean {
  return a.data === b.data && a.label === b.label && a.mime_type === b.mime_type;
}

function diffSinglePublisherLocal(
  before: PublisherLocal | undefined,
  after: PublisherLocal,
): PublisherLocalUpdatedFields | null {
  const before_phones = new Map((before?.phone ?? []).map((p) => [p.id, p]));
  const phone = (after.phone ?? []).filter((item) => {
    const prev = before_phones.get(item.id);
    return !prev || !isPhoneEqual(prev, item);
  });

  const before_addresses = new Map((before?.address ?? []).map((a) => [a.id, a]));
  const address = (after.address ?? []).filter((item) => {
    const prev = before_addresses.get(item.id);
    return !prev || !isAddressEqual(prev, item);
  });

  const before_emails = new Map((before?.email ?? []).map((e) => [e.id, e]));
  const email = (after.email ?? []).filter((item) => {
    const prev = before_emails.get(item.id);
    return !prev || !isEmailEqual(prev, item);
  });

  const before_contacts = new Map((before?.emergency_contact ?? []).map((c) => [c.id, c]));
  const emergency_contact = (after.emergency_contact ?? []).filter((item) => {
    const prev = before_contacts.get(item.id);
    return !prev || !isEmergencyContactEqual(prev, item);
  });

  const before_photos = new Map((before?.photo ?? []).map((p) => [p.id, p]));
  const photo = (after.photo ?? []).filter((item) => {
    const prev = before_photos.get(item.id);
    return !prev || !isPhotoEqual(prev, item);
  });

  const birth_date =
    after.birth_date?.value && after.birth_date.value !== (before?.birth_date?.value ?? "")
      ? after.birth_date.value
      : undefined;

  const baptism_date =
    after.baptism_date?.value && after.baptism_date.value !== (before?.baptism_date?.value ?? "")
      ? after.baptism_date.value
      : undefined;

  if (
    !birth_date &&
    !baptism_date &&
    phone.length === 0 &&
    address.length === 0 &&
    email.length === 0 &&
    emergency_contact.length === 0 &&
    photo.length === 0
  ) {
    return null;
  }

  return {
    publisher_id: after.publisher_id,
    birth_date,
    baptism_date,
    phone,
    address,
    email,
    emergency_contact,
    photo,
  };
}

/**
 * Computes which fields would be added or updated for each publisher if
 * `records` were merged into `existing`.
 */
export function diffPublisherLocalRecords(
  existing: PublisherLocal[],
  records: PublisherLocal[],
): PublisherLocalUpdatedFields[] {
  const before_map = new Map(existing.map((doc) => [doc.publisher_id, doc]));
  const after_map = new Map<string, PublisherLocal>();

  for (const raw of records) {
    const incoming = normalizePublisherLocal(raw);
    const current = after_map.get(incoming.publisher_id) ?? before_map.get(incoming.publisher_id);
    after_map.set(
      incoming.publisher_id,
      current ? mergePublisherLocal(current, incoming) : incoming,
    );
  }

  const updated: PublisherLocalUpdatedFields[] = [];
  for (const [publisher_id, after] of after_map) {
    const diff = diffSinglePublisherLocal(before_map.get(publisher_id), after);
    if (diff) {
      updated.push(diff);
    }
  }
  return updated;
}

export function parsePublisherLocalRecords(text: string): PublisherLocal[] {
  const parsed: unknown = JSON.parse(text);
  if (Array.isArray(parsed)) {
    return parsed as PublisherLocal[];
  }
  if (
    parsed &&
    typeof parsed === "object" &&
    "type" in parsed &&
    parsed.type === "publisher-local" &&
    "data" in parsed &&
    Array.isArray(parsed.data)
  ) {
    return parsed.data as PublisherLocal[];
  }
  throw new Error("Invalid file format: expected publisher-local data");
}

/**
 * Merges records into the local collection. Incoming records are matched by
 * `publisher_id`; conflicting values resolve to the most recently updated
 * (`updated_at`) value, and locally-only records are left untouched.
 */
export async function importPublisherLocalRecords(
  records: PublisherLocal[],
): Promise<PublisherLocalUpdatedFields[]> {
  const existing = await rxdb.publisher.find().exec();
  const existing_list = existing.map((doc) => doc.toJSON() as PublisherLocal);
  const updated = diffPublisherLocalRecords(existing_list, records);
  const existing_map = new Map(existing_list.map((doc) => [doc.publisher_id, doc]));

  const inserts = new Map<string, PublisherLocal>();
  for (const raw of records) {
    const incoming = normalizePublisherLocal(raw);
    const current = existing_map.get(incoming.publisher_id) ?? inserts.get(incoming.publisher_id);
    if (!current) {
      inserts.set(incoming.publisher_id, incoming);
    } else if (existing_map.has(incoming.publisher_id)) {
      const merged = mergePublisherLocal(current, incoming);
      await rxdb.publisher.upsert(merged);
      existing_map.set(incoming.publisher_id, merged);
    } else {
      inserts.set(incoming.publisher_id, mergePublisherLocal(current, incoming));
    }
  }
  if (inserts.size > 0) {
    const result = await rxdb.publisher.bulkInsert([...inserts.values()]);
    if (result.error.length > 0) {
      throw new Error(`Failed to import ${result.error.length} publisher record(s)`);
    }
  }
  return updated;
}

export async function importPublisherLocalData(file: File): Promise<PublisherLocalUpdatedFields[]> {
  const text = await file.text();
  const data = parsePublisherLocalRecords(text);
  return importPublisherLocalRecords(data);
}

export function generateExportFilename(): string {
  const date = new Date().toISOString().split("T")[0];
  return `publisher-local-${date}.json`;
}
