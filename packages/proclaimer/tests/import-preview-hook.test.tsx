import { afterEach, beforeEach, expect, test, vi } from "vite-plus/test";
import { act, cleanup, render, waitFor } from "@testing-library/react";

const live_query = vi.hoisted(() => ({
  mock: vi.fn(),
  index: 0,
}));

vi.mock("@tanstack/react-db", () => ({ useLiveQuery: live_query.mock }));
vi.mock("@amodeo/proclaimer/database/rxdb/database", () => ({ rxdb: {} }));
vi.mock("@amodeo/proclaimer/feature/publisher", () => ({ publisherCollection: {} }));
vi.mock("@amodeo/proclaimer/feature/territory", () => ({
  suburbCollection: {},
  streetCollection: {},
}));
vi.mock("../src/feature/publisher-local/collections/publisher-local.ts", () => ({
  publisherLocalCollection: {},
}));

import {
  usePublisherLocalImportPreview,
  type PublisherLocalImportPreview,
} from "../src/feature/publisher-local/components/import-preview-list/import-preview-list.tsx";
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

beforeEach(() => {
  live_query.index = 0;
  live_query.mock.mockImplementation(() => {
    // The hook always queries in this order: local, publishers, suburbs, streets.
    const slot = live_query.index++ % 4;
    if (slot === 0) return { data: existing, isLoading: false, isError: false };
    if (slot === 1) return { data: [], isLoading: false, isError: false };
    return { data: [], isLoading: false, isError: false };
  });
});

afterEach(cleanup);

function Probe({
  records,
  output,
}: {
  records: PublisherLocal[];
  output: { current?: PublisherLocalImportPreview };
}) {
  output.current = usePublisherLocalImportPreview(records);
  return null;
}

test("computes a deferred diff and tracks per-change selection", async () => {
  const output: { current?: PublisherLocalImportPreview } = {};
  render(<Probe records={incoming} output={output} />);

  await waitFor(() => expect(output.current?.items).not.toBeNull());
  expect(output.current?.items).toHaveLength(1);
  expect(output.current?.selected_change_count).toBe(1);

  const field = output.current?.items?.[0]?.fields[0];
  expect(field).toBeTruthy();
  act(() => output.current?.toggleChange(field!, false));
  expect(output.current?.selected_change_count).toBe(0);
  expect(output.current?.excluded_change_keys.has(field!.changeKey)).toBe(true);

  act(() => output.current?.toggleChange(field!, true));
  expect(output.current?.selected_change_count).toBe(1);
  expect(output.current?.excluded_change_keys.size).toBe(0);
});

test("select all and deselect all update every diff checkbox", async () => {
  const output: { current?: PublisherLocalImportPreview } = {};
  render(<Probe records={incoming} output={output} />);
  await waitFor(() => expect(output.current?.items).not.toBeNull());

  act(() => output.current?.deselectAll());
  expect(output.current?.selected_change_count).toBe(0);

  act(() => output.current?.selectAll());
  expect(output.current?.selected_change_count).toBe(1);
});
