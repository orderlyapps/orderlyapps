import { useEffect, useRef, useState } from "react";
import { createPeerConnection } from "../../../../webrtc/peer-connection.ts";
import {
  sendOverDataChannel,
  waitForDataChannelDrain,
  waitForDataChannelOpen,
} from "../../../../webrtc/data-channel.ts";
import {
  filterPublisherLocalExportFields,
  loadPublisherLocalRecordsForExport,
  OPTIONAL_PUBLISHER_EXPORT_FIELDS,
  type OptionalPublisherExportField,
} from "@amodeo/proclaimer/database/rxdb/helper/publisherLocalExportImport";
import type { SharePayload } from "../../../../webrtc/share-payload.ts";

const SESSION_TIMEOUT_SECONDS = 120;

function generateCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

function generateDeviceId(): string {
  return crypto.randomUUID();
}

export type SendSessionStatus = "waiting" | "connected" | "disconnected" | "expired" | "error";

export interface UseSendSessionResult {
  code: string;
  seconds_remaining: number;
  status: SendSessionStatus;
  error_message: string | null;
  sendPublisherData: () => Promise<number>;
}

export function useSendSession(
  is_open: boolean,
  optional_fields?: readonly OptionalPublisherExportField[],
): UseSendSessionResult {
  const [code, setCode] = useState(() => generateCode());
  const [seconds_remaining, setSecondsRemaining] = useState(SESSION_TIMEOUT_SECONDS);
  const [status, setStatus] = useState<SendSessionStatus>("waiting");
  const [error_message, setErrorMessage] = useState<string | null>(null);

  const peer_ref = useRef<ReturnType<typeof createPeerConnection> | null>(null);
  const data_channel_ref = useRef<RTCDataChannel | null>(null);
  const timer_ref = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!is_open) return;
    const session_code = generateCode();
    setCode(session_code);
    setStatus("waiting");
    setSecondsRemaining(SESSION_TIMEOUT_SECONDS);
    setErrorMessage(null);

    const device_id = generateDeviceId();
    const peer = createPeerConnection({
      session_id: session_code,
      device_id,
      onSubscribed: () => {
        peer.signaling.send({ type: "ready", from_device_id: device_id });
      },
      onPeerReady: () => {
        void peer_ref.current?.startNegotiation();
      },
      onConnected: () => {
        setStatus("connected");
        if (timer_ref.current) clearInterval(timer_ref.current);
      },
      onDisconnected: () => {
        setStatus((prev) => {
          if (prev === "connected") return "disconnected";
          if (prev === "waiting") return "expired";
          return prev;
        });
      },
      onError: (error) => {
        setStatus("error");
        setErrorMessage(error.message);
      },
    });
    peer_ref.current = peer;

    data_channel_ref.current = peer.createDataChannel("share");

    let remaining = SESSION_TIMEOUT_SECONDS;
    timer_ref.current = setInterval(() => {
      remaining -= 1;
      setSecondsRemaining(remaining);
      if (remaining <= 0) {
        clearInterval(timer_ref.current!);
        setStatus((prev) => (prev === "waiting" ? "expired" : prev));
        peer.close();
      }
    }, 1000);

    return () => {
      if (timer_ref.current) clearInterval(timer_ref.current);
      peer.close();
      peer_ref.current = null;
      data_channel_ref.current = null;
    };
  }, [is_open]);

  async function sendPublisherData(): Promise<number> {
    const channel = data_channel_ref.current;
    if (!channel) throw new Error("Data channel not available");
    try {
      await waitForDataChannelOpen(channel);
      const data = filterPublisherLocalExportFields(
        await loadPublisherLocalRecordsForExport(),
        // No selection means a full transfer — every optional detail included.
        optional_fields ?? OPTIONAL_PUBLISHER_EXPORT_FIELDS,
      );
      const payload: SharePayload = { type: "publisher-local", data };
      sendOverDataChannel(channel, payload);
      // Don't report success while the payload still sits in the send
      // buffer — the user may close the modal (and the connection) the
      // moment the confirmation appears.
      await waitForDataChannelDrain(channel);
      return data.length;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to send data";
      setStatus("error");
      setErrorMessage(message);
      throw new Error(message, { cause: error });
    }
  }

  return { code, seconds_remaining, status, error_message, sendPublisherData };
}
