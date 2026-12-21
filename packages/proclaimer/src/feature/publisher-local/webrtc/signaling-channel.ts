import { getSupabase } from "@amodeo/proclaimer/database/supabase/context";
import type {
  SignalingChannel,
  SignalingChannelOptions,
  SignalMessage,
} from "./signaling-types.ts";

function channelName(session_id: string): string {
  return `share-session:${session_id}`;
}

export function createSignalingChannel(options: SignalingChannelOptions): SignalingChannel {
  const { session_id, device_id, onMessage, onSubscribed, onError } = options;
  const supabase = getSupabase();
  let subscribed = false;
  let closed = false;
  let incoming = Promise.resolve();
  const reportError = (error: unknown) => {
    if (!closed) onError?.(error instanceof Error ? error : new Error(String(error)));
  };

  const channel = supabase.channel(channelName(session_id), {
    config: { broadcast: { self: false, ack: true } },
  });

  channel
    .on("broadcast", { event: "signal" }, (payload: unknown) => {
      const message = (payload as { payload?: SignalMessage }).payload;
      if (!message) return;
      if (message.from_device_id === device_id) return;
      incoming = incoming
        .then(async () => {
          if (!closed) await onMessage(message);
        })
        .catch(reportError);
    })
    .subscribe((status) => {
      if (status === "SUBSCRIBED" && onSubscribed && !subscribed) {
        subscribed = true;
        onSubscribed();
      }
      if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
        subscribed = false;
        reportError(
          new Error(`Signaling channel ${status.toLowerCase()} for session ${session_id}`),
        );
      }
    });

  return {
    send(message: SignalMessage) {
      if (closed) return;
      void channel
        .send({
          type: "broadcast",
          event: "signal",
          payload: { ...message, from_device_id: device_id },
        })
        .then((status) => {
          if (status !== "ok") throw new Error(`Signaling send failed: ${status}`);
        })
        .catch(reportError);
    },
    close() {
      closed = true;
      void supabase.removeChannel(channel).catch(reportError);
    },
  };
}
