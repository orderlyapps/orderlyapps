import { toTypedRxJsonSchema, type ExtractDocumentTypeFromTypedRxJsonSchema } from "rxdb";

export const PUBLISHER_LOCAL_PHOTO_DATA_MAX_LENGTH = 204800;

const version = {
  type: "object",
  properties: {
    created_by: { type: "string" },
    updated_by: { type: "string" },
    created_at: { type: "number" },
    updated_at: { type: "number" },
  },
  required: ["created_by", "updated_by", "created_at", "updated_at"],
} as const;

const phone = {
  type: "array",
  items: {
    type: "object",
    properties: {
      id: { type: "string" },
      number: { type: "string" },
      label: { type: "string" },
      version,
    },
    required: ["id", "number", "label", "version"],
  },
} as const;

const address = {
  type: "array",
  items: {
    type: "object",
    properties: {
      id: { type: "string" },
      label: { type: "string" },
      unit_number: { type: "string" },
      house_number: { type: "string" },
      street: { type: "string" },
      suburb: { type: "string" },
      coordinates: {
        type: "array",
        minItems: 2,
        maxItems: 3,
        items: { type: "number" },
      },
      version,
    },
    required: ["id", "label", "version"],
  },
} as const;

const email = {
  type: "array",
  items: {
    type: "object",
    properties: {
      id: { type: "string" },
      address: { type: "string" },
      label: { type: "string" },
      version,
    },
    required: ["id", "address", "label", "version"],
  },
} as const;

const emergency_contact = {
  type: "array",
  items: {
    type: "object",
    properties: {
      id: { type: "string" },
      first_name: { type: "string" },
      last_name: { type: "string" },
      relationship: { type: "string" },
      email,
      phone,
      address,
      version,
    },
    required: ["id", "first_name", "last_name", "relationship", "phone", "version"],
  },
} as const;

const versioned_string = {
  type: "object",
  properties: {
    value: { type: "string" },
    version,
  },
  required: ["value", "version"],
} as const;

export const publisherSchemaLiteral = {
  version: 1,
  primaryKey: "publisher_id",
  type: "object",
  properties: {
    publisher_id: {
      type: "string",
      maxLength: 100, // <- the primary key must have maxLength
    },
    confidential_id: {
      type: "string",
    },
    phone,
    address,
    email,
    emergency_contact,
    photo: {
      type: "array",
      items: {
        type: "object",
        properties: {
          id: { type: "string" },
          label: { type: "string" },
          data: { type: "string", maxLength: PUBLISHER_LOCAL_PHOTO_DATA_MAX_LENGTH },
          mime_type: { type: "string" },
          created_by: { type: "string" },
          updated_by: { type: "string" },
          created_at: { type: "number" },
          updated_at: { type: "number" },
        },
        required: [
          "id",
          "label",
          "data",
          "mime_type",
          "created_by",
          "updated_by",
          "created_at",
          "updated_at",
        ],
      },
    },
    birth_date: versioned_string,
    baptism_date: versioned_string,
    version,
  },
  required: ["confidential_id", "publisher_id", "version"],
} as const;

export const schemaTyped = toTypedRxJsonSchema(publisherSchemaLiteral);

export type PublisherLocal = ExtractDocumentTypeFromTypedRxJsonSchema<typeof schemaTyped>;

export type Version = PublisherLocal["version"];
export type Address = PublisherLocal["address"];
export type Phone = PublisherLocal["phone"];
export type Email = PublisherLocal["email"];
export type EmergencyContact = PublisherLocal["emergency_contact"];
export type Photo = PublisherLocal["photo"];

export type PublisherLocalPhone = NonNullable<PublisherLocal["phone"]>[number];
export type PublisherLocalAddress = NonNullable<PublisherLocal["address"]>[number];
export type PublisherLocalEmail = NonNullable<PublisherLocal["email"]>[number];
export type PublisherLocalEmergencyContact = NonNullable<
  PublisherLocal["emergency_contact"]
>[number];
export type PublisherLocalPhoto = NonNullable<PublisherLocal["photo"]>[number];

/**
 * Minimal wire-format guard: a record without a publisher_id can never be
 * merged or previewed, so anything else is rejected before import.
 */
export function isPublisherLocalRecord(value: unknown): value is PublisherLocal {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const record = value as Partial<PublisherLocal>;
  return typeof record.publisher_id === "string" && record.publisher_id.length > 0;
}

type ImportValidationResult = string | null;

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validateOptionalVersion(value: unknown, path: string): ImportValidationResult {
  if (value === undefined) return null;
  if (!isObjectRecord(value)) return `${path} must be a version object`;
  for (const key of ["created_by", "updated_by"] as const) {
    if (typeof value[key] !== "string") return `${path}.${key} must be a string`;
  }
  for (const key of ["created_at", "updated_at"] as const) {
    if (typeof value[key] !== "number" || !Number.isFinite(value[key])) {
      return `${path}.${key} must be a number`;
    }
  }
  return null;
}

function validateOptionalStringFields(
  record: Record<string, unknown>,
  keys: readonly string[],
  path: string,
): ImportValidationResult {
  for (const key of keys) {
    const value = record[key];
    if (value !== undefined && typeof value !== "string") {
      return `${path}.${key} must be a string`;
    }
  }
  return null;
}

function validateItemIdAndVersion(entry: unknown, path: string): ImportValidationResult {
  if (!isObjectRecord(entry)) return `${path} must be an object`;
  if (typeof entry.id !== "string" || entry.id.length === 0) {
    return `${path}.id must be a non-empty string`;
  }
  return validateOptionalVersion(entry.version, `${path}.version`);
}

function validatePhoneEntry(entry: unknown, path: string): ImportValidationResult {
  const item_error = validateItemIdAndVersion(entry, path);
  if (item_error) return item_error;
  const item = entry as Record<string, unknown>;
  if (typeof item.number !== "string") return `${path}.number must be a string`;
  if (typeof item.label !== "string") return `${path}.label must be a string`;
  return null;
}

function validateAddressEntry(entry: unknown, path: string): ImportValidationResult {
  const item_error = validateItemIdAndVersion(entry, path);
  if (item_error) return item_error;
  const item = entry as Record<string, unknown>;
  if (typeof item.label !== "string") return `${path}.label must be a string`;
  const string_error = validateOptionalStringFields(
    item,
    ["unit_number", "house_number", "street", "suburb"],
    path,
  );
  if (string_error) return string_error;
  if (item.coordinates !== undefined) {
    if (
      !Array.isArray(item.coordinates) ||
      item.coordinates.length < 2 ||
      item.coordinates.length > 3 ||
      item.coordinates.some((coordinate) => typeof coordinate !== "number")
    ) {
      return `${path}.coordinates must be an array of two or three numbers`;
    }
  }
  return null;
}

function validateEmailEntry(entry: unknown, path: string): ImportValidationResult {
  const item_error = validateItemIdAndVersion(entry, path);
  if (item_error) return item_error;
  const item = entry as Record<string, unknown>;
  if (typeof item.address !== "string") return `${path}.address must be a string`;
  if (typeof item.label !== "string") return `${path}.label must be a string`;
  return null;
}

function validatePhotoEntry(entry: unknown, path: string): ImportValidationResult {
  if (!isObjectRecord(entry)) return `${path} must be an object`;
  if (typeof entry.id !== "string" || entry.id.length === 0) {
    return `${path}.id must be a non-empty string`;
  }
  for (const key of ["label", "data", "mime_type"] as const) {
    if (typeof entry[key] !== "string") return `${path}.${key} must be a string`;
  }
  if ((entry.data as string).length > PUBLISHER_LOCAL_PHOTO_DATA_MAX_LENGTH) {
    return `${path}.data exceeds the device storage limit`;
  }
  const string_error = validateOptionalStringFields(entry, ["created_by", "updated_by"], path);
  if (string_error) return string_error;
  for (const key of ["created_at", "updated_at"] as const) {
    const value = entry[key];
    if (value !== undefined && (typeof value !== "number" || !Number.isFinite(value))) {
      return `${path}.${key} must be a number`;
    }
  }
  return null;
}

function validateEntryList(
  value: unknown,
  path: string,
  validateEntry: (entry: unknown, path: string) => ImportValidationResult,
): ImportValidationResult {
  if (value === undefined || !Array.isArray(value)) return null;
  for (const [index, entry] of value.entries()) {
    const error = validateEntry(entry, `${path}[${index}]`);
    if (error) return error;
  }
  return null;
}

function validateImportDate(value: unknown, path: string): ImportValidationResult {
  if (value === undefined) return null;
  if (typeof value === "string") return null;
  if (!isObjectRecord(value)) return `${path} must be a date string or versioned date object`;
  if (typeof value.value !== "string") return `${path}.value must be a string`;
  return validateOptionalVersion(value.version, `${path}.version`);
}

function validateEmergencyContactEntry(entry: unknown, path: string): ImportValidationResult {
  const item_error = validateItemIdAndVersion(entry, path);
  if (item_error) return item_error;
  const contact = entry as Record<string, unknown>;
  for (const key of ["first_name", "last_name", "relationship"] as const) {
    if (typeof contact[key] !== "string") return `${path}.${key} must be a string`;
  }
  if (!Array.isArray(contact.phone)) return `${path}.phone must be an array`;
  const phone_error = validateEntryList(contact.phone, `${path}.phone`, validatePhoneEntry);
  if (phone_error) return phone_error;
  for (const [field, validator] of [
    ["email", validateEmailEntry],
    ["address", validateAddressEntry],
  ] as const) {
    const error = validateEntryList(contact[field], `${path}.${field}`, validator);
    if (error) return error;
  }
  return null;
}

function validatePublisherLocalImportRecord(record: PublisherLocal): ImportValidationResult {
  const value = record as unknown as Record<string, unknown>;
  if (record.publisher_id.length > 100) return "publisher_id exceeds 100 characters";
  if (value.confidential_id !== undefined && typeof value.confidential_id !== "string") {
    return "confidential_id must be a string";
  }
  const version_error = validateOptionalVersion(value.version, "version");
  if (version_error) return version_error;
  for (const [field, validator] of [
    ["phone", validatePhoneEntry],
    ["address", validateAddressEntry],
    ["email", validateEmailEntry],
    ["photo", validatePhotoEntry],
  ] as const) {
    const error = validateEntryList(value[field], field, validator);
    if (error) return error;
  }
  const contact_error = validateEntryList(
    value.emergency_contact,
    "emergency_contact",
    validateEmergencyContactEntry,
  );
  if (contact_error) return contact_error;
  for (const field of ["birth_date", "baptism_date"] as const) {
    const error = validateImportDate(value[field], field);
    if (error) return error;
  }
  return null;
}

export function validatePublisherLocalImportRecords(records: PublisherLocal[]): void {
  for (const record of records) {
    const error = validatePublisherLocalImportRecord(record);
    if (error) {
      throw new Error(`Invalid publisher data for ${record.publisher_id}: ${error}`);
    }
  }
}
