// The chunk envelope and chunk size are part of the cross-app sharing
// protocol — both ends must agree on them exactly, so do not change these
// without versioning the payload type.
const CHUNK_SIZE = 64000;

interface ChunkEnvelope {
  type: "chunk";
  chunk_index: number;
  total_chunks: number;
  data: string;
}

/**
 * Sends a JSON-serializable payload over an RTCDataChannel. Large payloads
 * are split into chunks so they fit within the SCTP message buffer.
 */
export function sendOverDataChannel(channel: RTCDataChannel, payload: unknown): void {
  const message = JSON.stringify(payload);

  if (message.length <= CHUNK_SIZE) {
    channel.send(message);
    return;
  }

  const totalChunks = Math.ceil(message.length / CHUNK_SIZE);
  for (let index = 0; index < totalChunks; index++) {
    const chunk = message.slice(index * CHUNK_SIZE, (index + 1) * CHUNK_SIZE);
    const envelope: ChunkEnvelope = {
      type: "chunk",
      chunk_index: index,
      total_chunks: totalChunks,
      data: chunk,
    };
    channel.send(JSON.stringify(envelope));
  }
}

function isChunkEnvelope(parsed: unknown): parsed is ChunkEnvelope {
  if (typeof parsed !== "object" || parsed === null) return false;
  const envelope = parsed as Partial<ChunkEnvelope>;
  return (
    envelope.type === "chunk" &&
    typeof envelope.chunk_index === "number" &&
    typeof envelope.total_chunks === "number" &&
    typeof envelope.data === "string"
  );
}

/**
 * Listens to an RTCDataChannel and invokes `onMessage` once a full JSON
 * payload has been received (handles both single messages and chunked
 * messages). Data channels are ordered and reliable, so chunks of one
 * message always arrive contiguously and in order.
 */
export function onDataChannelMessage<T>(
  channel: RTCDataChannel,
  onMessage: (payload: T) => void,
  onError?: (error: Error) => void,
): void {
  const chunks: Map<number, string> = new Map();
  let expectedChunks = 0;

  channel.onmessage = (event) => {
    try {
      const raw = event.data as string;
      const parsed: unknown = JSON.parse(raw);

      if (isChunkEnvelope(parsed)) {
        // A new message starting before the previous one completed discards
        // the partial assembly rather than mixing chunks of two payloads.
        if (parsed.chunk_index === 0 || expectedChunks === 0) {
          chunks.clear();
          expectedChunks = parsed.total_chunks;
        }
        if (parsed.total_chunks !== expectedChunks) {
          throw new Error("Inconsistent chunk count in incoming data");
        }
        chunks.set(parsed.chunk_index, parsed.data);

        if (chunks.size === expectedChunks) {
          let fullMessage = "";
          for (let index = 0; index < expectedChunks; index++) {
            const chunk = chunks.get(index);
            if (chunk === undefined) throw new Error(`Missing chunk ${index}`);
            fullMessage += chunk;
          }
          chunks.clear();
          expectedChunks = 0;
          onMessage(JSON.parse(fullMessage) as T);
        }
      } else {
        // Single-message payload.
        onMessage(parsed as T);
      }
    } catch (error) {
      if (onError) onError(error instanceof Error ? error : new Error(String(error)));
    }
  };
}

/**
 * Waits for a data channel to open before resolving.
 */
export function waitForDataChannelOpen(channel: RTCDataChannel, timeoutMs = 30000): Promise<void> {
  return new Promise((resolve, reject) => {
    if (channel.readyState === "open") {
      resolve();
      return;
    }
    if (channel.readyState === "closing" || channel.readyState === "closed") {
      reject(new Error("Data channel is already closed"));
      return;
    }

    const timer = setTimeout(() => reject(new Error("Data channel open timed out")), timeoutMs);

    channel.onopen = () => {
      clearTimeout(timer);
      resolve();
    };
    channel.onerror = () => {
      clearTimeout(timer);
      reject(new Error("Data channel failed to open"));
    };
  });
}

/**
 * Resolves once everything passed to `channel.send` has been flushed into
 * the transport, so the UI can safely report the data as sent (and the user
 * can close the modal) without dropping a large payload still sitting in
 * the send buffer. Polls rather than relying on the `bufferedamountlow`
 * event, whose firing conditions differ across browsers.
 */
export function waitForDataChannelDrain(channel: RTCDataChannel, timeoutMs = 30000): Promise<void> {
  return new Promise((resolve, reject) => {
    const started = Date.now();
    const poll = () => {
      if (channel.bufferedAmount === 0) {
        resolve();
        return;
      }
      if (channel.readyState !== "open") {
        reject(new Error("Connection closed before the data was fully sent"));
        return;
      }
      if (Date.now() - started >= timeoutMs) {
        reject(new Error("Timed out flushing data to the connected device"));
        return;
      }
      setTimeout(poll, 100);
    };
    poll();
  });
}
