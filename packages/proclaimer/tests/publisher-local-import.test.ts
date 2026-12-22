import { beforeEach, expect, test, vi } from "vite-plus/test";

const store = vi.hoisted(() => ({ docs: new Map<string, any>() }));

vi.mock("@amodeo/proclaimer/database/rxdb/database", () => ({
  rxdb: {
    publisher: {
      find: () => ({
        exec: async () =>
          [...store.docs.values()].map((doc) => ({ toJSON: () => structuredClone(doc) })),
      }),
      upsert: async (doc: any) => {
        store.docs.set(doc.publisher_id, structuredClone(doc));
      },
      bulkInsert: async (docs: any[]) => {
        const error: unknown[] = [];
        for (const doc of docs) {
          if (store.docs.has(doc.publisher_id)) {
            error.push(new Error("duplicate"));
          } else {
            store.docs.set(doc.publisher_id, structuredClone(doc));
          }
        }
        return { error };
      },
    },
  },
}));

import {
  buildPublisherLocalCsv,
  diffPublisherLocalRecords,
  generateCsvFilename,
  generateExportFilename,
  importPublisherLocalRecords,
  normalizePublisherLocal,
  parsePublisherLocalRecords,
  PUBLISHER_LOCAL_FILE_ACCEPT,
} from "../src/database/rxdb/helper/publisherLocalExportImport.ts";
import type {
  PublisherLocal,
  Version,
} from "../src/feature/publisher-local/schemas/publisher-local.ts";

function version(overrides: Partial<Version> = {}): Version {
  return { created_by: "u1", updated_by: "u1", created_at: 1, updated_at: 1, ...overrides };
}

function record(overrides: Partial<PublisherLocal> = {}): PublisherLocal {
  return {
    publisher_id: "pub-1",
    confidential_id: "conf-1",
    version: version(),
    ...overrides,
  };
}

function stored(overrides: Partial<PublisherLocal> = {}) {
  store.docs.set("pub-1", record(overrides));
}

beforeEach(() => {
  store.docs.clear();
});

test("parsePublisherLocalRecords accepts arrays and envelopes but rejects invalid records", () => {
  const doc = record();
  expect(parsePublisherLocalRecords(JSON.stringify([doc]))).toEqual([doc]);
  expect(
    parsePublisherLocalRecords(JSON.stringify({ type: "publisher-local", data: [doc] })),
  ).toEqual([doc]);
  expect(() => parsePublisherLocalRecords(JSON.stringify({ type: "other", data: [] }))).toThrow(
    "Invalid file format",
  );
  expect(() => parsePublisherLocalRecords(JSON.stringify([{ confidential_id: "x" }]))).toThrow(
    "publisher_id",
  );
});

test("normalizePublisherLocal fills legacy metadata and drops malformed entries", () => {
  const legacy = {
    publisher_id: "pub-1",
    confidential_id: "conf-1",
    phone: [{ id: "p1", number: "123", label: "Mobile" }],
    email: [{ id: "e1", address: "a@b.c", label: "Home" }, "oops", { address: "no-id@b.c" }],
    birth_date: "1990-05-01",
    emergency_contact: [
      { id: "c1", first_name: "Jane", last_name: "Doe", relationship: "Wife", phone: [] },
    ],
  } as unknown as PublisherLocal;

  const normalized = normalizePublisherLocal(legacy);

  expect(normalized.phone?.[0]?.version.updated_at).toBe(0);
  expect(normalized.email?.map((item) => item.id)).toEqual(["e1"]);
  expect(normalized.birth_date).toEqual({
    value: "1990-05-01",
    version: { created_by: "", updated_by: "", created_at: 0, updated_at: 0 },
  });
  expect(normalized.emergency_contact?.[0]?.phone).toEqual([]);
});

test("normalizePublisherLocal canonicalizes equivalent Australian phone numbers", () => {
  const normalized = normalizePublisherLocal({
    publisher_id: "pub-1",
    phone: [
      { id: "p1", number: "0412345678", label: "Mobile" },
      { id: "p2", number: "0412 345 678", label: "Mobile" },
    ],
  } as unknown as PublisherLocal);

  expect(normalized.phone?.[0]?.number).toBe("+61 412 345 678");
  expect(normalized.phone?.[1]?.number).toBe("+61 412 345 678");
});

test("diffPublisherLocalRecords reports only added or changed fields", () => {
  const existing = [
    record({
      phone: [{ id: "p1", number: "111", label: "Mobile", version: version({ updated_at: 5 }) }],
    }),
    record({ publisher_id: "pub-2", confidential_id: "conf-2" }),
  ];
  const incoming = [
    record({
      phone: [
        { id: "p1", number: "111", label: "Mobile", version: version({ updated_at: 5 }) },
        { id: "p2", number: "222", label: "Home", version: version({ updated_at: 6 }) },
      ],
      birth_date: { value: "1990-01-01", version: version({ updated_at: 6 }) },
    }),
    record({
      publisher_id: "pub-2",
      confidential_id: "conf-2",
      email: [{ id: "e1", address: "x@y.z", label: "Home", version: version() }],
    }),
  ];

  const diffs = diffPublisherLocalRecords(existing, incoming);

  expect(diffs).toHaveLength(3);
  expect(diffs.find((d) => d.type === "detail" && d.field === "phone")).toMatchObject({
    action: "add",
    item: { id: "p2" },
  });
  expect(diffs.find((d) => d.type === "date")).toMatchObject({
    action: "add",
    field: "birth_date",
  });
  expect(diffs.find((d) => d.publisher_id === "pub-2")).toMatchObject({
    action: "add",
    type: "detail",
    field: "email",
  });
});

test("diffPublisherLocalRecords returns nothing when data matches or fields are omitted", () => {
  const existing = [
    record({
      phone: [{ id: "p1", number: "111", label: "Mobile", version: version({ updated_at: 5 }) }],
    }),
  ];
  expect(diffPublisherLocalRecords(existing, existing)).toEqual([]);
  // An omitted collection is not authoritative — only an explicitly empty one
  // can produce removals.
  expect(diffPublisherLocalRecords(existing, [record()])).toEqual([]);
});

test("diffPublisherLocalRecords reports explicitly empty collections as removals", () => {
  const existing = [
    record({
      phone: [{ id: "p1", number: "111", label: "Mobile", version: version({ updated_at: 20 }) }],
    }),
  ];
  const incoming = [record({ phone: [], version: version({ created_at: 1, updated_at: 10 }) })];

  const diffs = diffPublisherLocalRecords(existing, incoming);

  expect(diffs).toHaveLength(1);
  expect(diffs[0]).toMatchObject({
    type: "detail",
    field: "phone",
    action: "remove",
    item: { id: "p1", number: "111" },
  });
});

test("diffPublisherLocalRecords reports explicitly empty imported dates as removals", () => {
  const existing = [
    record({ birth_date: { value: "1990-01-01", version: version({ updated_at: 5 }) } }),
  ];
  const incoming = [{ ...record(), birth_date: "" } as unknown as PublisherLocal];

  const diffs = diffPublisherLocalRecords(existing, incoming);

  expect(diffs).toHaveLength(1);
  expect(diffs[0]).toMatchObject({
    type: "date",
    field: "birth_date",
    action: "remove",
    value: { value: "1990-01-01" },
  });
});

test("diffPublisherLocalRecords reports nested emergency contact detail removals", () => {
  const existing = [
    record({
      emergency_contact: [
        {
          id: "c1",
          first_name: "Jane",
          last_name: "Doe",
          relationship: "Wife",
          phone: [
            { id: "p1", number: "111", label: "Mobile", version: version({ updated_at: 5 }) },
          ],
          version: version({ updated_at: 5 }),
        },
      ],
    }),
  ];
  const incoming = [
    record({
      emergency_contact: [
        {
          id: "c1",
          first_name: "Jane",
          last_name: "Doe",
          relationship: "Wife",
          phone: [],
          version: version({ updated_at: 10 }),
        },
      ],
    }),
  ];

  const diffs = diffPublisherLocalRecords(existing, incoming);

  expect(diffs).toHaveLength(1);
  expect(diffs[0]).toMatchObject({
    type: "contact_detail",
    contact_id: "c1",
    field: "phone",
    action: "remove",
    item: { id: "p1" },
  });
});

test("diffPublisherLocalRecords ignores older incoming conflicting values", () => {
  const existing = [
    record({
      phone: [{ id: "p1", number: "111", label: "Mobile", version: version({ updated_at: 10 }) }],
    }),
  ];
  const incoming = [
    record({
      phone: [{ id: "p1", number: "999", label: "Mobile", version: version({ updated_at: 1 }) }],
    }),
  ];

  expect(diffPublisherLocalRecords(existing, incoming)).toEqual([]);
});

test("importPublisherLocalRecords inserts new records and updates newer existing values", async () => {
  stored({
    phone: [{ id: "p1", number: "111", label: "Mobile", version: version({ updated_at: 5 }) }],
  });

  const applied = await importPublisherLocalRecords([
    record({
      phone: [{ id: "p1", number: "999", label: "Mobile", version: version({ updated_at: 10 }) }],
    }),
    record({
      publisher_id: "pub-2",
      confidential_id: "conf-2",
      email: [{ id: "e1", address: "x@y.z", label: "Home", version: version() }],
    }),
  ]);

  expect(applied.map((change) => change.publisher_id).sort()).toEqual(["pub-1", "pub-2"]);
  expect(store.docs.get("pub-1").phone[0].number).toBe("999");
  expect(store.docs.get("pub-2").publisher_id).toBe("pub-2");
});

test("importPublisherLocalRecords keeps local data when the incoming value is older", async () => {
  stored({
    phone: [{ id: "p1", number: "111", label: "Mobile", version: version({ updated_at: 10 }) }],
  });

  const applied = await importPublisherLocalRecords([
    record({
      phone: [{ id: "p1", number: "999", label: "Mobile", version: version({ updated_at: 1 }) }],
    }),
  ]);

  expect(applied).toEqual([]);
  expect(store.docs.get("pub-1").phone[0].number).toBe("111");
});

test("importPublisherLocalRecords applies removals by default and honors opt-outs", async () => {
  stored({
    phone: [{ id: "p1", number: "111", label: "Mobile", version: version({ updated_at: 5 }) }],
  });
  const incoming = [record({ phone: [], version: version({ created_at: 1, updated_at: 10 }) })];
  const [removal] = diffPublisherLocalRecords([store.docs.get("pub-1")], incoming);
  expect(removal?.action).toBe("remove");

  const opted_out = await importPublisherLocalRecords(incoming, {
    excludedChangeKeys: new Set([removal?.key ?? ""]),
  });
  expect(opted_out).toEqual([]);
  expect(store.docs.get("pub-1").phone).toHaveLength(1);

  const applied = await importPublisherLocalRecords(incoming);
  expect(applied.map((change) => change.key)).toEqual([removal?.key]);
  expect(store.docs.get("pub-1").phone).toEqual([]);
});

test("importPublisherLocalRecords applies selected date and nested contact removals", async () => {
  stored({
    birth_date: { value: "1990-01-01", version: version({ updated_at: 5 }) },
    emergency_contact: [
      {
        id: "c1",
        first_name: "Jane",
        last_name: "Doe",
        relationship: "Wife",
        phone: [{ id: "p1", number: "111", label: "Mobile", version: version({ updated_at: 5 }) }],
        version: version({ updated_at: 5 }),
      },
    ],
  });
  const incoming = [
    {
      ...record({
        emergency_contact: [
          {
            id: "c1",
            first_name: "Jane",
            last_name: "Doe",
            relationship: "Wife",
            phone: [],
            version: version({ updated_at: 10 }),
          },
        ],
      }),
      birth_date: "",
    } as unknown as PublisherLocal,
  ];

  await importPublisherLocalRecords(incoming);

  expect(store.docs.get("pub-1").birth_date).toBeUndefined();
  expect(store.docs.get("pub-1").emergency_contact[0].phone).toEqual([]);
});

test("importPublisherLocalRecords honors opt-outs for individual additions and updates", async () => {
  stored({
    phone: [{ id: "p1", number: "111", label: "Mobile", version: version({ updated_at: 5 }) }],
  });
  const incoming = [
    record({
      phone: [
        { id: "p1", number: "999", label: "Mobile", version: version({ updated_at: 10 }) },
        { id: "p2", number: "222", label: "Home", version: version({ updated_at: 10 }) },
      ],
    }),
  ];
  const changes = diffPublisherLocalRecords([store.docs.get("pub-1")], incoming);
  const update = changes.find((change) => change.type === "detail" && change.item.id === "p1");
  const addition = changes.find((change) => change.type === "detail" && change.item.id === "p2");

  const applied = await importPublisherLocalRecords(incoming, {
    excludedChangeKeys: new Set([update?.key ?? ""]),
  });

  expect(applied.map((change) => change.key)).toEqual([addition?.key]);
  expect(store.docs.get("pub-1").phone.map((phone: any) => [phone.id, phone.number])).toEqual([
    ["p1", "111"],
    ["p2", "222"],
  ]);
});

test("importPublisherLocalRecords merges confidential metadata without reporting a detail change", async () => {
  stored({ confidential_id: "" });

  const applied = await importPublisherLocalRecords([record({ confidential_id: "conf-imported" })]);

  expect(applied).toEqual([]);
  expect(store.docs.get("pub-1").confidential_id).toBe("conf-imported");
});

test("importPublisherLocalRecords refreshes unchanged item metadata without reporting a change", async () => {
  stored({
    phone: [{ id: "p1", number: "111", label: "Mobile", version: version({ updated_at: 5 }) }],
  });

  const applied = await importPublisherLocalRecords([
    record({
      phone: [
        {
          id: "p1",
          number: "111",
          label: "Mobile",
          version: version({ updated_at: 10, updated_by: "u2" }),
        },
      ],
    }),
  ]);

  expect(applied).toEqual([]);
  expect(store.docs.get("pub-1").phone[0].version).toMatchObject({
    updated_at: 10,
    updated_by: "u2",
  });
});

test("publisher local import validation rejects malformed detail entries before diffing", () => {
  const malformed_missing_id = [{ ...record(), phone: [{}] }] as unknown as PublisherLocal[];
  const malformed_missing_content = [
    { ...record(), phone: [{ id: "p1" }] },
  ] as unknown as PublisherLocal[];

  expect(() => diffPublisherLocalRecords([], malformed_missing_id)).toThrow("phone[0].id");
  expect(() => diffPublisherLocalRecords([], malformed_missing_content)).toThrow("phone[0].number");
  expect(() => parsePublisherLocalRecords(JSON.stringify(malformed_missing_id))).toThrow(
    "phone[0].id",
  );
});

test("omitted nested emergency contact collections leave local details untouched", () => {
  const contact_version = version({ updated_at: 5 });
  const existing = [
    record({
      emergency_contact: [
        {
          id: "c1",
          first_name: "Jane",
          last_name: "Doe",
          relationship: "Wife",
          phone: [],
          email: [
            { id: "e1", address: "jane@example.com", label: "Home", version: contact_version },
          ],
          version: contact_version,
        },
      ],
    }),
  ];
  const incoming = [
    record({
      emergency_contact: [
        {
          id: "c1",
          first_name: "Jane",
          last_name: "Doe",
          relationship: "Wife",
          phone: [],
          version: contact_version,
        },
      ],
    }),
  ];

  expect(diffPublisherLocalRecords(existing, incoming)).toEqual([]);
});

test("explicitly empty nested emergency contact collections still produce removals", () => {
  const contact_version = version({ updated_at: 5 });
  const existing = [
    record({
      emergency_contact: [
        {
          id: "c1",
          first_name: "Jane",
          last_name: "Doe",
          relationship: "Wife",
          phone: [],
          email: [
            { id: "e1", address: "jane@example.com", label: "Home", version: contact_version },
          ],
          version: contact_version,
        },
      ],
    }),
  ];
  const incoming = [
    record({
      emergency_contact: [
        {
          id: "c1",
          first_name: "Jane",
          last_name: "Doe",
          relationship: "Wife",
          phone: [],
          email: [],
          version: version({ updated_at: 10 }),
        },
      ],
    }),
  ];

  const diffs = diffPublisherLocalRecords(existing, incoming);

  expect(diffs).toHaveLength(1);
  expect(diffs[0]).toMatchObject({
    type: "contact_detail",
    contact_id: "c1",
    field: "email",
    action: "remove",
    item: { id: "e1" },
  });
});

test("malformed import records fail before any local write", async () => {
  stored({
    phone: [{ id: "p1", number: "111", label: "Mobile", version: version({ updated_at: 5 }) }],
  });
  const malformed = [{ ...record(), phone: [{ id: "p2" }] }] as unknown as PublisherLocal[];

  await expect(importPublisherLocalRecords(malformed)).rejects.toThrow("phone[0].number");
  expect(store.docs.get("pub-1").phone).toHaveLength(1);
  expect(store.docs.has("pub-2")).toBe(false);
});

test("applying an emergency contact update preserves omitted nested collections", async () => {
  const existing_contact_version = version({ updated_at: 5 });
  stored({
    emergency_contact: [
      {
        id: "c1",
        first_name: "Jane",
        last_name: "Doe",
        relationship: "Wife",
        phone: [],
        email: [
          {
            id: "e1",
            address: "jane@example.com",
            label: "Home",
            version: existing_contact_version,
          },
        ],
        version: existing_contact_version,
      },
    ],
  });

  await importPublisherLocalRecords([
    record({
      emergency_contact: [
        {
          id: "c1",
          first_name: "Janet",
          last_name: "Doe",
          relationship: "Wife",
          phone: [],
          version: version({ updated_at: 10 }),
        },
      ],
    }),
  ]);

  const contact = store.docs.get("pub-1").emergency_contact[0];
  expect(contact.first_name).toBe("Janet");
  expect(contact.email).toHaveLength(1);
});

test("publisher local import validation rejects malformed emergency contacts", () => {
  const contact = {
    id: "c1",
    first_name: "Jane",
    last_name: "Doe",
    relationship: "Wife",
    version: version(),
  };
  const missing_phone = [
    { ...record(), emergency_contact: [contact] },
  ] as unknown as PublisherLocal[];
  const non_array_phone = [
    { ...record(), emergency_contact: [{ ...contact, phone: "0412345678" }] },
  ] as unknown as PublisherLocal[];
  const missing_name = [
    {
      ...record(),
      emergency_contact: [{ ...contact, phone: [], first_name: undefined }],
    },
  ] as unknown as PublisherLocal[];

  expect(() => diffPublisherLocalRecords([], missing_phone)).toThrow(
    "emergency_contact[0].phone must be an array",
  );
  expect(() => diffPublisherLocalRecords([], non_array_phone)).toThrow(
    "emergency_contact[0].phone must be an array",
  );
  expect(() => diffPublisherLocalRecords([], missing_name)).toThrow(
    "emergency_contact[0].first_name must be a string",
  );
});

test("export filenames use local date and time with the publishers extension", () => {
  expect(generateExportFilename(new Date(2025, 0, 2, 3, 4, 5))).toBe(
    "publisher-local-2025-01-02-03-04-05.publishers",
  );
  expect(generateCsvFilename(new Date(2025, 0, 2, 3, 4, 5))).toBe(
    "publisher-local-2025-01-02-03-04-05.csv",
  );
  expect(PUBLISHER_LOCAL_FILE_ACCEPT).toBe(".publishers,.ord,.json,.txt");
});

test("buildPublisherLocalCsv flattens selected fields into escaped CSV rows", () => {
  const csv = buildPublisherLocalCsv(
    [
      record({
        phone: [
          { id: "p1", number: "+61 412 345 678", label: "Mobile", version: version() },
          { id: "p2", number: "", label: "Fax", version: version() },
        ],
        email: [
          { id: "e1", address: "a@b.c", label: "Home", version: version() },
          { id: "e2", address: "", label: "Work", version: version() },
        ],
        address: [
          {
            id: "a1",
            label: "Home",
            unit_number: "4",
            house_number: "12",
            street: "11111111-1111-4111-8111-111111111111",
            suburb: "22222222-2222-4222-8222-222222222222",
            version: version(),
          },
          { id: "a2", label: "Empty", version: version() },
        ],
        emergency_contact: [
          {
            id: "c1",
            first_name: "Jane",
            last_name: "Doe",
            relationship: "Wife",
            phone: [{ id: "cp1", number: "123", label: "", version: version() }],
            version: version(),
          },
        ],
        photo: [
          {
            id: "ph1",
            label: "Front",
            data: "BASE64DATA",
            mime_type: "image/jpeg",
            created_by: "",
            updated_by: "",
            created_at: 0,
            updated_at: 0,
          },
        ],
        birth_date: { value: "1990-05-01", version: version() },
      }),
      record({ publisher_id: "pub-2", confidential_id: "conf-2" }),
    ],
    ["phone", "address", "email", "emergency_contact", "photo", "birth_date"],
    {
      publisherNames: new Map([
        ["pub-1", "Smith, John"],
        ["pub-2", "=1+1"],
      ]),
      streets: [{ id: "11111111-1111-4111-8111-111111111111", name: "Example Street" }],
      suburbs: [{ id: "22222222-2222-4222-8222-222222222222", name: "Springfield" }],
    },
  );

  const lines = csv.trimEnd().split("\n");
  expect(lines[0]).toBe(
    "publisher_id,name,Phone numbers,Addresses,Email addresses,Emergency contacts,Photos,Birth date",
  );
  expect(lines[1]).toBe(
    'pub-1,"Smith, John",Mobile: +61 412 345 678,Home: 4/12 Example Street Springfield,Home: a@b.c,Jane Doe - Wife — 123,Front,1990-05-01',
  );
  // Formula-leading cells are neutralized; empty labeled items are dropped.
  expect(lines[2]).toBe("pub-2,'=1+1,,,,,,");
  expect(csv).not.toContain("BASE64DATA");
});
