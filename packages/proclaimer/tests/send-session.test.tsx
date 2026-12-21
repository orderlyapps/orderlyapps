import { afterEach, beforeEach, expect, test, vi } from "vite-plus/test";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { StrictMode } from "react";
import { useSendSession } from "../src/feature/publisher-local/components/data-sharing/components/send-modal/use-send-session.ts";

const mocks = vi.hoisted(() => ({
  invoke: vi.fn(),
  channels: [] as { session_id: string }[],
}));

vi.mock("@amodeo/proclaimer/database/supabase/context", () => ({
  getSupabase: () => ({ functions: { invoke: mocks.invoke } }),
}));
vi.mock("@amodeo/proclaimer/database/rxdb/database", () => ({ rxdb: {} }));
vi.mock("../src/feature/publisher-local/webrtc/signaling-channel.ts", () => ({
  createSignalingChannel: (options: { session_id: string }) => {
    mocks.channels.push(options);
    return { send: vi.fn(), close: vi.fn() };
  },
}));

class MockPeerConnection {
  setConfiguration = vi.fn();
  createDataChannel = vi.fn(() => ({ readyState: "connecting" }));
  close = vi.fn();
}

beforeEach(() => {
  mocks.channels.length = 0;
  mocks.invoke.mockReset();
  mocks.invoke.mockResolvedValue({
    data: {
      iceServers: [
        { urls: "turn:turn.cloudflare.com:3478", username: "user", credential: "password" },
      ],
    },
    error: null,
  });
  vi.stubGlobal("RTCPeerConnection", MockPeerConnection);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test("requests credentials once on opening and not again on rerender", async () => {
  const { result, rerender } = renderHook(({ is_open }) => useSendSession(is_open), {
    initialProps: { is_open: false },
  });
  expect(mocks.invoke).not.toHaveBeenCalled();
  rerender({ is_open: true });
  await waitFor(() => expect(mocks.invoke).toHaveBeenCalledTimes(1));
  expect(mocks.channels).toHaveLength(1);
  expect(mocks.channels[0].session_id).toBe(result.current.code);
  rerender({ is_open: true });
  await act(async () => {});
  expect(mocks.invoke).toHaveBeenCalledTimes(1);
});

test("creates one fresh session per reopening", async () => {
  const { result, rerender } = renderHook(({ is_open }) => useSendSession(is_open), {
    initialProps: { is_open: true },
  });
  await waitFor(() => expect(mocks.invoke).toHaveBeenCalledTimes(1));
  rerender({ is_open: false });
  rerender({ is_open: true });
  await waitFor(() => expect(mocks.invoke).toHaveBeenCalledTimes(2));
  expect(mocks.channels).toHaveLength(2);
  expect(mocks.channels[1].session_id).toBe(result.current.code);
});

test("does not request credentials for a sender discarded before initialization", async () => {
  const { unmount } = renderHook(() => useSendSession(true));
  unmount();
  await act(async () => {});
  expect(mocks.invoke).not.toHaveBeenCalled();
});

test("does not consume additional quota for Strict Mode effect replay", async () => {
  renderHook(() => useSendSession(true), { wrapper: StrictMode });
  await waitFor(() => expect(mocks.invoke).toHaveBeenCalledTimes(1));
});
