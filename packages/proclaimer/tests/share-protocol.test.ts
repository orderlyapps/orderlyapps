import { expect, test, vi } from "vite-plus/test";

vi.mock("@amodeo/proclaimer/database/rxdb/database", () => ({ rxdb: {} }));
import {
  onDataChannelMessage,
  sendOverDataChannel,
} from "../src/feature/publisher-local/webrtc/data-channel.ts";
import { parseSharePayloadRecords } from "../src/feature/publisher-local/webrtc/share-payload.ts";
import { filterPublisherLocalExportFields } from "../src/database/rxdb/helper/publisherLocalExportImport.ts";
import type { PublisherLocal } from "../src/feature/publisher-local/schemas/publisher-local.ts";

function validRecord(): PublisherLocal {
  return {
    publisher_id: "pub-1",
    confidential_id: "conf-1",
    version: { created_by: "", updated_by: "", created_at: 0, updated_at: 0 },
  } as PublisherLocal;
}

function fakeChannel() {
  return {
    sent: [] as string[],
    send(data: string) {
      this.sent.push(data);
    },
    onmessage: null as ((event: MessageEvent) => void) | null,
  };
}

// --- Payload validation -----------------------------------------------------

test("accepts a valid publisher-local share payload", () => {
  const records = parseSharePayloadRecords({ type: "publisher-local", data: [validRecord()] });
  expect(records).toHaveLength(1);
});

test("rejects payloads that are not publisher data", () => {
  expect(() => parseSharePayloadRecords(null)).toThrow("not a recognized share payload");
  expect(() => parseSharePayloadRecords({ type: "heartbeat" })).toThrow("not publisher data");
});

test("rejects records missing a publisher_id", () => {
  expect(() =>
    parseSharePayloadRecords({ type: "publisher-local", data: [{ phone: [] }] }),
  ).toThrow("invalid");
});

test("rejects deeply malformed detail entries before import", () => {
  expect(() =>
    parseSharePayloadRecords({
      type: "publisher-local",
      data: [{ ...validRecord(), phone: [{}] }],
    }),
  ).toThrow("phone[0].id");
});

// --- Chunking protocol ------------------------------------------------------

test("small payloads travel as a single bare JSON message", () => {
  const channel = fakeChannel();
  const payload = { type: "publisher-local", data: [validRecord()] };
  sendOverDataChannel(channel as unknown as RTCDataChannel, payload);
  expect(channel.sent).toHaveLength(1);
  // Protocol compatibility: no envelope wrapper for small payloads.
  expect(JSON.parse(channel.sent[0]!)).toEqual(payload);
});

test("large payloads use the chunk envelope and roundtrip losslessly", () => {
  const channel = fakeChannel();
  // Photos are base64 — a large string forces chunking realistically.
  const big = {
    type: "publisher-local",
    data: [{ ...validRecord(), padding: "x".repeat(200000) }],
  };
  sendOverDataChannel(channel as unknown as RTCDataChannel, big);
  expect(channel.sent.length).toBeGreaterThan(1);
  for (const [index, raw] of channel.sent.entries()) {
    const envelope = JSON.parse(raw) as Record<string, unknown>;
    expect(envelope.type).toBe("chunk");
    expect(envelope.chunk_index).toBe(index);
    expect(envelope.total_chunks).toBe(channel.sent.length);
    expect(typeof envelope.data).toBe("string");
    expect((envelope.data as string).length).toBeLessThanOrEqual(64000);
  }

  // Reassemble through the receiver exactly as the peer would.
  const receiver = fakeChannel();
  const received: unknown[] = [];
  onDataChannelMessage(receiver as unknown as RTCDataChannel, (payload) => received.push(payload));
  for (const raw of channel.sent) {
    receiver.onmessage!({ data: raw } as MessageEvent);
  }
  expect(received).toEqual([big]);
});

test("chunked and single messages can arrive back to back", () => {
  const sender = fakeChannel();
  const big = { type: "publisher-local", data: [{ ...validRecord(), padding: "y".repeat(70000) }] };
  sendOverDataChannel(sender as unknown as RTCDataChannel, big);

  const receiver = fakeChannel();
  const received: unknown[] = [];
  onDataChannelMessage(receiver as unknown as RTCDataChannel, (payload) => received.push(payload));
  for (const raw of sender.sent) {
    receiver.onmessage!({ data: raw } as MessageEvent);
  }
  receiver.onmessage!({ data: JSON.stringify({ type: "heartbeat" }) } as MessageEvent);
  expect(received).toEqual([big, { type: "heartbeat" }]);
});

test("malformed messages surface through onError instead of throwing", () => {
  const receiver = fakeChannel();
  const errors: Error[] = [];
  onDataChannelMessage(
    receiver as unknown as RTCDataChannel,
    () => {},
    (error) => errors.push(error),
  );
  receiver.onmessage!({ data: "not json" } as MessageEvent);
  expect(errors).toHaveLength(1);
});

// --- Export field filtering -------------------------------------------------

test("filter keeps identity fields and honors the selection", () => {
  const doc = {
    ...validRecord(),
    phone: [{ id: "ph-1", number: "123", label: "Mobile", version: validRecord().version }],
    photo: [],
  } as unknown as PublisherLocal;
  const [filtered] = filterPublisherLocalExportFields([doc], ["phone"]);
  expect(filtered.publisher_id).toBe("pub-1");
  expect(filtered.phone).toHaveLength(1);
  // Selected-but-missing fields are written explicitly so removal-capable
  // receivers treat them as authoritative; unselected fields are omitted.
  expect((filtered as Record<string, unknown>).photo).toBeUndefined();
  expect((filtered as Record<string, unknown>).address).toBeUndefined();
});

test("filter writes selected empty collections explicitly", () => {
  const [filtered] = filterPublisherLocalExportFields([validRecord()], ["phone", "birth_date"]);
  expect(filtered.phone).toEqual([]);
  expect(filtered.birth_date).toEqual({
    value: "",
    version: { created_by: "", updated_by: "", created_at: 0, updated_at: 0 },
  });
});
