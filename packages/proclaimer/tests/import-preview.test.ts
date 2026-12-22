import { expect, test, vi } from "vite-plus/test";

vi.mock("@amodeo/proclaimer/database/rxdb/database", () => ({ rxdb: {} }));
vi.mock("@amodeo/proclaimer/feature/publisher", () => ({ publisherCollection: {} }));
vi.mock("@amodeo/proclaimer/feature/territory", () => ({
  suburbCollection: {},
  streetCollection: {},
}));
vi.mock("../src/feature/publisher-local/collections/publisher-local.ts", () => ({
  publisherLocalCollection: {},
}));

import { buildImportPreviewItems } from "../src/feature/publisher-local/components/import-preview-list/import-preview-list.tsx";
import type { Publisher } from "../src/feature/publisher/schemas/publisher.ts";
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

const publisher = {
  id: "pub-1",
  first_name: "John",
  last_name: "Smith",
  display_name: "Johnny",
  congregation_id: "cong-1",
  standing: "publisher",
  type: "publisher",
  gender: "male",
} as Publisher;

test("buildImportPreviewItems formats current and new values for updates", () => {
  const existing = [
    record({
      phone: [{ id: "p1", number: "111", label: "Mobile", version: version({ updated_at: 5 }) }],
    }),
  ];
  const incoming = [
    record({
      phone: [{ id: "p1", number: "999", label: "Mobile", version: version({ updated_at: 10 }) }],
    }),
  ];

  const [item] = buildImportPreviewItems({
    records: incoming,
    existing,
    publishers: [publisher],
  });

  expect(item?.publisher_name).toBe("Smith, Johnny");
  expect(item?.fields).toHaveLength(1);
  expect(item?.fields[0]).toMatchObject({
    action: "update",
    label: "Mobile Phone",
    value: "999",
    previousValue: "111",
  });
});

test("buildImportPreviewItems separates removal metadata for the removals section", () => {
  const existing = [
    record({
      address: [
        {
          id: "a1",
          label: "Home",
          house_number: "1",
          street: "Main Street",
          suburb: "Springfield",
          version: version({ updated_at: 5 }),
        },
      ],
    }),
  ];
  const incoming = [record({ address: [] })];

  const [item] = buildImportPreviewItems({
    records: incoming,
    existing,
    publishers: [publisher],
  });

  expect(item?.removal_count).toBe(1);
  expect(item?.fields).toHaveLength(1);
  expect(item?.fields[0]).toMatchObject({
    action: "remove",
    label: "Home Address",
    previousValue: "1 Main Street Springfield",
  });
});

test("buildImportPreviewItems returns no rows when there are no importable changes", () => {
  const existing = [record()];
  expect(
    buildImportPreviewItems({ records: [record()], existing, publishers: [publisher] }),
  ).toEqual([]);
});
