import {
  isPublisherLocalRecord,
  validatePublisherLocalImportRecords,
  type PublisherLocal,
} from "../schemas/publisher-local.ts";

/**
 * Wire payload sent over the WebRTC data channel. The shape is part of the
 * cross-app sharing protocol — both apps send and expect exactly these
 * types, so new fields must stay optional and these types must not be
 * renamed.
 */
export type SharePayload =
  | {
      type: "publisher-local";
      data: PublisherLocal[];
    }
  | {
      type: "heartbeat";
    };

/**
 * Validates a received share payload and returns its publisher-local records.
 * Throws with a user-presentable message when the payload is not usable —
 * records missing a publisher_id can never be merged or previewed.
 */
export function parseSharePayloadRecords(payload: unknown): PublisherLocal[] {
  if (typeof payload !== "object" || payload === null || !("type" in payload)) {
    throw new Error("Received data is not a recognized share payload");
  }
  if ((payload as { type: unknown }).type !== "publisher-local") {
    throw new Error("Received data is not publisher data");
  }
  const data = (payload as { data?: unknown }).data;
  if (!Array.isArray(data) || !data.every(isPublisherLocalRecord)) {
    throw new Error("Received publisher data is invalid");
  }
  validatePublisherLocalImportRecords(data);
  return data;
}
