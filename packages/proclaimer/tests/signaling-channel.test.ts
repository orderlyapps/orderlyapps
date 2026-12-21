import { beforeEach, expect, test, vi } from "vite-plus/test";
import { createSignalingChannel } from "../src/feature/publisher-local/webrtc/signaling-channel.ts";

const mocks = vi.hoisted(() => ({
  channel: vi.fn(),
  send: vi.fn(),
  removeChannel: vi.fn(),
  receive: null as any,
  status: null as any,
}));
vi.mock("@amodeo/proclaimer/database/supabase/context", () => ({
  getSupabase: () => ({ channel: mocks.channel, removeChannel: mocks.removeChannel }),
}));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.send.mockResolvedValue("ok");
  mocks.removeChannel.mockResolvedValue("ok");
  const channel = {
    on: (_type: string, _filter: unknown, callback: any) => {
      mocks.receive = callback;
      return channel;
    },
    subscribe: (callback: any) => {
      mocks.status = callback;
      return channel;
    },
    send: mocks.send,
  };
  mocks.channel.mockReturnValue(channel);
});

test("processes signaling messages serially", async () => {
  const processed: string[] = [];
  let release!: () => void;
  const blocked = new Promise<void>((resolve) => {
    release = resolve;
  });
  const signaling = createSignalingChannel({
    session_id: "ABCDEF",
    device_id: "sender",
    onMessage: async (message) => {
      if (message.type === "offer") await blocked;
      processed.push(message.type);
    },
  });
  mocks.receive({ payload: { type: "offer", sdp: "offer", from_device_id: "receiver" } });
  mocks.receive({ payload: { type: "ready", from_device_id: "receiver" } });
  await vi.waitFor(() => expect(processed).toEqual([]));
  release();
  await vi.waitFor(() => expect(processed).toEqual(["offer", "ready"]));
  signaling.close();
});

test("reports unsuccessful broadcast sends", async () => {
  mocks.send.mockResolvedValue("timed out");
  const onError = vi.fn();
  const signaling = createSignalingChannel({
    session_id: "ABCDEF",
    device_id: "sender",
    onMessage: vi.fn(),
    onError,
  });
  signaling.send({ type: "ready", from_device_id: "sender" });
  await vi.waitFor(() =>
    expect(onError).toHaveBeenCalledWith(
      expect.objectContaining({ message: "Signaling send failed: timed out" }),
    ),
  );
  expect(mocks.channel).toHaveBeenCalledWith("share-session:ABCDEF", {
    config: { broadcast: { self: false, ack: true } },
  });
  signaling.close();
});
