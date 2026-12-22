import { afterEach, beforeEach, expect, test, vi } from "vite-plus/test";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";

const live_query = vi.hoisted(() => ({
  mock: vi.fn(),
  index: 0,
  local_error: false,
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

import { ImportPublisherDataButton } from "../src/feature/publisher-local/components/import-publisher-data-button/import-publisher-data-button.tsx";
import type {
  PublisherLocal,
  Version,
} from "../src/feature/publisher-local/schemas/publisher-local.ts";

function version(overrides: Partial<Version> = {}): Version {
  return { created_by: "u1", updated_by: "u1", created_at: 1, updated_at: 1, ...overrides };
}

function incomingRecord(): PublisherLocal {
  return {
    publisher_id: "pub-1",
    confidential_id: "conf-1",
    version: version(),
    phone: [{ id: "p1", number: "111", label: "Mobile", version: version() }],
  };
}

function selectImportFile() {
  const input = document.querySelector('input[type="file"]');
  expect(input).toBeTruthy();
  const file = new File([JSON.stringify([incomingRecord()])], "import.json", {
    type: "application/json",
  });
  fireEvent.change(input!, { target: { files: [file] } });
}

async function flushDeferredDiff() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 10));
  });
}

beforeEach(() => {
  live_query.index = 0;
  live_query.local_error = false;
  live_query.mock.mockImplementation(() => {
    // The hook always queries in this order: local, publishers, suburbs, streets.
    const slot = live_query.index++ % 4;
    if (slot === 0) {
      return { data: [], isLoading: false, isError: live_query.local_error };
    }
    return { data: [], isLoading: false, isError: false };
  });
});

afterEach(cleanup);

test("shows the selectable import preview when local publisher data loads", async () => {
  render(<ImportPublisherDataButton />);
  selectImportFile();

  await flushDeferredDiff();

  expect(await screen.findByText("Import 1 change")).toBeTruthy();
});

test("blocks the preview and import action when local publisher data errors", async () => {
  live_query.local_error = true;
  render(<ImportPublisherDataButton />);
  selectImportFile();

  expect(await screen.findByText(/could not be loaded/)).toBeTruthy();
  await flushDeferredDiff();

  expect(screen.queryByText(/Import \d+ changes?/)).toBeNull();
  expect(screen.queryByText("Select all")).toBeNull();
});
