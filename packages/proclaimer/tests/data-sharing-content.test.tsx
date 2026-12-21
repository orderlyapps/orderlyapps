import { afterEach, beforeEach, expect, test, vi } from "vite-plus/test";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { DataSharingContent } from "../src/feature/publisher-local/components/data-sharing/data-sharing-content.tsx";

const state = vi.hoisted(() => ({ session: undefined as any }));
vi.mock("@amodeo/proclaimer/feature/permission", () => ({ useAuthSession: () => state.session }));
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
vi.mock(
  "../src/feature/publisher-local/components/data-sharing/components/receive-modal/receive-modal.tsx",
  () => ({
    ReceiveModal: ({ is_open }: { is_open: boolean }) =>
      is_open ? <div>Receive session</div> : null,
  }),
);
vi.mock(
  "../src/feature/publisher-local/components/data-sharing/components/export-modal/export-modal.tsx",
  () => ({
    ExportModal: ({ is_open }: { is_open: boolean }) => (is_open ? <div>Export file</div> : null),
  }),
);
vi.mock(
  "../src/feature/publisher-local/components/data-sharing/components/import-modal/import-modal.tsx",
  () => ({
    ImportModal: ({ is_open }: { is_open: boolean }) => (is_open ? <div>Import file</div> : null),
  }),
);

beforeEach(() => {
  state.session = null;
});
afterEach(cleanup);

test.each([null, { user: { is_anonymous: true } }])(
  "offers sign-in instead of starting signed-out sharing",
  (session) => {
    state.session = session;
    render(<DataSharingContent />);
    expect(screen.queryByRole("button", { name: "Send" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Receive" })).toBeNull();
    expect(screen.getByRole("link", { name: "Sign in to share data" }).getAttribute("href")).toBe(
      "/settings/profile",
    );
    fireEvent.click(screen.getByRole("button", { name: "Export" }));
    expect(screen.getByText("Export file")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Import" }));
    expect(screen.getByText("Import file")).toBeTruthy();
  },
);

test("waits for authentication before allowing network sharing", () => {
  state.session = undefined;
  render(<DataSharingContent />);
  expect(screen.queryByRole("button", { name: "Send" })).toBeNull();
  expect(screen.queryByRole("link")).toBeNull();
  expect(screen.getByText("Checking sign-in…")).toBeTruthy();
});

test.each(["Send", "Receive"])("allows signed-in users to start %s", (label) => {
  state.session = { user: { is_anonymous: false } };
  render(<DataSharingContent />);
  fireEvent.click(screen.getByRole("button", { name: label }));
  expect(screen.getByText(`${label} session`)).toBeTruthy();
});

test("closes sharing sessions on sign-out and does not reopen them after sign-in", () => {
  state.session = { user: { is_anonymous: false } };
  const { rerender } = render(<DataSharingContent />);
  fireEvent.click(screen.getByRole("button", { name: "Send" }));
  state.session = null;
  rerender(<DataSharingContent />);
  expect(screen.queryByText("Send session")).toBeNull();
  state.session = { user: { is_anonymous: false } };
  rerender(<DataSharingContent />);
  expect(screen.queryByText("Send session")).toBeNull();
});
