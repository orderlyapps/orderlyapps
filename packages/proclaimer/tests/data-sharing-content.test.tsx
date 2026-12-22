import { afterEach, beforeEach, expect, test, vi } from "vite-plus/test";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { DataSharingContent } from "../src/feature/publisher-local/components/data-sharing/data-sharing-content.tsx";

const state = vi.hoisted(() => ({ session: undefined as any }));
vi.mock("@amodeo/proclaimer/feature/permission", () => ({ useAuthSession: () => state.session }));
vi.mock("@amodeo/proclaimer/database/rxdb/database", () => ({ rxdb: {} }));
vi.mock("@tanstack/react-db", () => ({
  useLiveQuery: () => ({ data: [], isLoading: false, isError: false }),
}));
vi.mock("@amodeo/proclaimer/feature/publisher", () => ({
  publisherCollection: {},
  getPublisherDisplayName: (publisher: any) => `${publisher.last_name}, ${publisher.first_name}`,
}));
vi.mock("@amodeo/proclaimer/feature/territory", () => ({
  suburbCollection: {},
  streetCollection: {},
}));
vi.mock("@amodeo/proclaimer/ui/components/layout/space/Space", () => ({ Space: () => null }));
vi.mock("@amodeo/proclaimer/ui/components/inputs/button/text/TextButton", () => ({
  TextButton: ({
    label,
    on_click,
    routerLink,
  }: {
    label: string;
    on_click?: () => void;
    routerLink?: string;
  }) =>
    routerLink ? <a href={routerLink}>{label}</a> : <button onClick={on_click}>{label}</button>,
}));
vi.mock(
  "../src/feature/publisher-local/components/data-sharing/components/send-modal/send-modal.tsx",
  () => ({
    SendModal: ({ is_open }: { is_open: boolean }) => (is_open ? <div>Send session</div> : null),
  }),
);
const receive_mock = vi.hoisted(() => ({
  on_records: null as null | ((records: unknown) => void),
}));
vi.mock(
  "../src/feature/publisher-local/components/data-sharing/components/receive-modal/receive-modal.tsx",
  () => ({
    ReceiveModal: ({
      is_open,
      on_records,
    }: {
      is_open: boolean;
      on_records: (r: unknown) => void;
    }) => {
      receive_mock.on_records = on_records;
      return is_open ? <div>Receive session</div> : null;
    },
  }),
);
vi.mock(
  "../src/feature/publisher-local/components/import-preview-list/import-preview-list.tsx",
  () => ({
    ImportPreviewList: () => <div>Import preview</div>,
    usePublisherLocalImportPreview: () => ({
      items: [],
      is_loading: false,
      is_error: false,
      excluded_change_keys: new Set(),
      selected_change_count: 0,
      selected_removal_count: 0,
      toggleChange: () => {},
      selectAll: () => {},
      deselectAll: () => {},
    }),
  }),
);

beforeEach(() => {
  state.session = null;
});
afterEach(cleanup);

test.each([null, { user: { is_anonymous: true } }])(
  "offers sign-in instead of network sharing but keeps file workflows",
  (session) => {
    state.session = session;
    render(<DataSharingContent />);
    expect(screen.queryByRole("button", { name: "Receive from another device" })).toBeNull();
    expect(
      screen.getAllByRole("link", { name: "Sign in to share data" })[0].getAttribute("href"),
    ).toBe("/settings/profile");
    // File import stays available without sign-in.
    expect(screen.getByRole("button", { name: "Select file" })).toBeTruthy();
    expect(document.querySelector('input[type="file"]')?.getAttribute("accept")).toBe(
      ".publishers,.ord,.json,.txt",
    );
  },
);

test("waits for authentication before allowing network sharing", () => {
  state.session = undefined;
  render(<DataSharingContent />);
  expect(screen.queryByRole("button", { name: "Receive from another device" })).toBeNull();
  expect(screen.getByText("Checking sign-in…")).toBeTruthy();
});

test("signed-in users can start receiving from the import view", () => {
  state.session = { user: { is_anonymous: false } };
  render(<DataSharingContent />);
  fireEvent.click(screen.getByRole("button", { name: "Receive from another device" }));
  expect(screen.getByText("Receive session")).toBeTruthy();
});

test("signed-in users can start sending from the export view", async () => {
  state.session = { user: { is_anonymous: false } };
  render(<DataSharingContent />);
  expect(screen.queryByRole("button", { name: "Send to another device" })).toBeNull();
  // happy-dom doesn't wire Stencil's segment click behavior — drive the
  // ionChange event the segment would emit instead.
  const segment = document.querySelector("ion-segment")!;
  fireEvent(segment, new CustomEvent("ionChange", { detail: { value: "export" }, bubbles: true }));
  const sendButton = await screen.findByRole("button", { name: "Send to another device" });
  fireEvent.click(sendButton);
  expect(screen.getByText("Send session")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Export file" })).toBeTruthy();
});

test("received records feed the import preview in the import view", async () => {
  state.session = { user: { is_anonymous: false } };
  render(<DataSharingContent />);
  fireEvent.click(screen.getByRole("button", { name: "Receive from another device" }));
  expect(receive_mock.on_records).toBeTruthy();
  receive_mock.on_records!([{ publisher_id: "pub-1" }]);
  await waitFor(() => expect(screen.getByText("Import preview")).toBeTruthy());
  expect(screen.getByText("Data received from connected device")).toBeTruthy();
});

test("closes sharing sessions on sign-out and does not reopen them after sign-in", () => {
  state.session = { user: { is_anonymous: false } };
  const { rerender } = render(<DataSharingContent />);
  fireEvent.click(screen.getByRole("button", { name: "Receive from another device" }));
  expect(screen.getByText("Receive session")).toBeTruthy();
  state.session = null;
  rerender(<DataSharingContent />);
  expect(screen.queryByText("Receive session")).toBeNull();
  state.session = { user: { is_anonymous: false } };
  rerender(<DataSharingContent />);
  expect(screen.queryByText("Receive session")).toBeNull();
});
