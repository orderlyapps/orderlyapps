import { useEffect, useState } from "react";
import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonInputOtp,
  IonNote,
  IonSpinner,
  IonTitle,
  IonToolbar,
} from "@ionic/react";
import { ResponsiveModal } from "@amodeo/proclaimer/ui/components/display/responsive-modal/ResponsiveModal";
import { CloseIconButton } from "@amodeo/proclaimer/ui/components/inputs/button/icon/close/CloseIconButton";
import { Space } from "@amodeo/proclaimer/ui/components/layout/space/Space";
import type { PublisherLocal } from "@amodeo/proclaimer/feature/publisher-local";
import { useReceiveSession } from "./use-receive-session.ts";

interface Props {
  is_open: boolean;
  onClose: () => void;
  /** Called with validated records as soon as they arrive — the modal closes
   * itself and the caller drives the preview/import flow. */
  on_records: (records: PublisherLocal[]) => void;
}

export function ReceiveModal({ is_open, onClose, on_records }: Props) {
  const [code, setCode] = useState("");
  const { status, error_message, received_records, connect, reset } = useReceiveSession();

  useEffect(() => {
    if (!is_open) return;
    reset();
    setCode("");
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset identity changes would loop
  }, [is_open]);

  // Keyed on payload identity only: records can only arrive while the peer
  // is open, so `is_open` is not needed — and depending on it would re-fire
  // with the stale previous payload when the modal is reopened (the reset in
  // the effect above hasn't applied yet within the same commit).
  useEffect(() => {
    if (!received_records) return;
    on_records(received_records);
    onClose();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fire once per payload, not per callback identity
  }, [received_records]);

  function handleClose() {
    reset();
    setCode("");
    onClose();
  }

  function handleConnect(value: string) {
    const trimmed = value.trim().toUpperCase();
    if (trimmed.length !== 6) return;
    connect(trimmed);
  }

  return (
    <ResponsiveModal isOpen={is_open} onDidDismiss={handleClose} fullscreen={false}>
      <IonHeader>
        <IonToolbar>
          <IonTitle>Receive Data</IonTitle>
          <IonButtons slot="end">
            <CloseIconButton on_click={handleClose} skip_confirmation />
          </IonButtons>
        </IonToolbar>
      </IonHeader>
      <IonContent className="ion-padding">
        {status === "idle" && (
          <>
            <IonNote color="medium" style={{ display: "block", textAlign: "center" }}>
              Enter the code shown on the sending device:
            </IonNote>
            <IonInputOtp
              length={6}
              type="text"
              fill="outline"
              autocapitalize="characters"
              value={code}
              onIonInput={(event) => setCode((event.detail.value ?? "").toUpperCase())}
              onIonComplete={(event) => handleConnect(event.detail.value ?? "")}
              style={{ margin: "0.5rem auto", display: "flex", justifyContent: "center" }}
            />
            <Space />
            <IonButton
              expand="block"
              onClick={() => handleConnect(code)}
              disabled={code.trim().length !== 6}
            >
              Connect
            </IonButton>
          </>
        )}

        {status === "connecting" && (
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: "1rem",
              paddingTop: "1rem",
            }}
          >
            <IonSpinner name="crescent" style={{ width: 48, height: 48 }} />
            <IonNote>Connecting…</IonNote>
          </div>
        )}

        {status === "connected" && (
          <div style={{ textAlign: "center", paddingTop: "1rem" }}>
            <p
              style={{ color: "var(--ion-color-success)", fontWeight: "bold", fontSize: "1.2rem" }}
            >
              Connected
            </p>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: "0.5rem",
              }}
            >
              <IonSpinner name="dots" />
              <IonNote>Waiting for data…</IonNote>
            </div>
          </div>
        )}

        {status === "disconnected" && (
          <div style={{ textAlign: "center", paddingTop: "1rem" }}>
            <p style={{ color: "var(--ion-color-warning)" }}>
              Connection lost. Close and try again.
            </p>
          </div>
        )}

        {status === "error" && (
          <div style={{ textAlign: "center", paddingTop: "1rem" }}>
            <p style={{ color: "var(--ion-color-danger)" }}>Error: {error_message}</p>
            <Space />
            <IonButton fill="outline" onClick={reset}>
              Try again
            </IonButton>
          </div>
        )}
      </IonContent>
    </ResponsiveModal>
  );
}
