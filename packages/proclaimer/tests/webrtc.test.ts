import { afterEach, beforeEach, expect, test, vi } from "vite-plus/test";
import { createPeerConnection } from "../src/feature/publisher-local/webrtc/peer-connection.ts";

const mocks = vi.hoisted(() => ({
  invoke: vi.fn(),
  send: vi.fn(),
  close: vi.fn(),
  signaling_options: null as any,
}));

vi.mock("@amodeo/proclaimer/database/supabase/context", () => ({
  getSupabase: () => ({ functions: { invoke: mocks.invoke } }),
}));
vi.mock("../src/feature/publisher-local/webrtc/signaling-channel.ts", () => ({
  createSignalingChannel: (options: any) => {
    mocks.signaling_options = options;
    return { send: mocks.send, close: mocks.close };
  },
}));

class MockPeerConnection {
  signalingState = "stable";
  connectionState = "new";
  setConfiguration = vi.fn();
  createOffer = vi.fn(async () => ({ sdp: "offer" }));
  setLocalDescription = vi.fn(async () => {});
  setRemoteDescription = vi.fn(async () => {});
  addIceCandidate = vi.fn(async () => {});
  close = vi.fn();
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers();
  vi.stubGlobal("RTCPeerConnection", MockPeerConnection);
  mocks.invoke.mockResolvedValue({
    data: {
      iceServers: [
        { urls: "turn:turn.cloudflare.com:3478", username: "user", credential: "password" },
      ],
    },
    error: null,
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test("loads TURN credentials before creating an offer", async () => {
  const peer = createPeerConnection({ session_id: "ABCDEF", device_id: "sender" });
  await peer.startNegotiation();
  expect(mocks.invoke).toHaveBeenCalledWith("turn-credentials");
  expect((peer.pc as unknown as MockPeerConnection).setConfiguration).toHaveBeenCalledWith({
    iceServers: expect.arrayContaining([expect.objectContaining({ username: "user" })]),
  });
  expect((peer.pc as unknown as MockPeerConnection).createOffer).toHaveBeenCalled();
  peer.close();
});

test("does not negotiate when credential issuance fails", async () => {
  mocks.invoke.mockResolvedValue({ data: null, error: new Error("unauthorized") });
  const onError = vi.fn();
  const peer = createPeerConnection({ session_id: "ABCDEF", device_id: "sender", onError });
  await peer.startNegotiation();
  expect((peer.pc as unknown as MockPeerConnection).createOffer).not.toHaveBeenCalled();
  expect(onError).toHaveBeenCalledWith(
    expect.objectContaining({ message: expect.stringMatching(/TURN/) }),
  );
  peer.close();
});

test("explains the retry delay when credential issuance is rate limited", async () => {
  mocks.invoke.mockResolvedValue({
    data: null,
    error: { context: new Response(null, { status: 429 }) },
  });
  const onError = vi.fn();
  const peer = createPeerConnection({ session_id: "ABCDEF", device_id: "sender", onError });
  await peer.startNegotiation();
  expect(onError).toHaveBeenCalledWith(
    expect.objectContaining({ message: "Too many sharing attempts. Try again in 10 minutes." }),
  );
  expect((peer.pc as unknown as MockPeerConnection).createOffer).not.toHaveBeenCalled();
  peer.close();
});

test("retries readiness until the peer responds and stops on close", async () => {
  const peer = createPeerConnection({ session_id: "ABCDEF", device_id: "sender" });
  await mocks.signaling_options.onSubscribed();
  await vi.advanceTimersByTimeAsync(2000);
  expect(mocks.send).toHaveBeenCalledTimes(2);
  await mocks.signaling_options.onMessage({ type: "ready", from_device_id: "receiver" });
  await vi.advanceTimersByTimeAsync(2000);
  expect(mocks.send).toHaveBeenCalledTimes(2);
  peer.close();
  expect(vi.getTimerCount()).toBe(0);
});

test("remembers readiness received before waitForPeerReady", async () => {
  const peer = createPeerConnection({ session_id: "ABCDEF", device_id: "sender" });
  await mocks.signaling_options.onMessage({ type: "ready", from_device_id: "receiver" });
  await expect(peer.waitForPeerReady()).resolves.toBeUndefined();
  peer.close();
});

test("closing during credential loading does not subscribe or configure a closed peer", async () => {
  let resolve!: (value: unknown) => void;
  mocks.invoke.mockReturnValue(
    new Promise((r) => {
      resolve = r;
    }),
  );
  const onSubscribed = vi.fn();
  const peer = createPeerConnection({ session_id: "ABCDEF", device_id: "sender", onSubscribed });
  await Promise.resolve();
  expect(mocks.invoke).toHaveBeenCalledTimes(1);
  peer.close();
  resolve({
    data: {
      iceServers: [{ urls: "turn:turn.cloudflare.com:3478", username: "u", credential: "p" }],
    },
    error: null,
  });
  await peer.startNegotiation();
  await mocks.signaling_options.onSubscribed();
  expect((peer.pc as unknown as MockPeerConnection).setConfiguration).not.toHaveBeenCalled();
  expect(onSubscribed).not.toHaveBeenCalled();
});
