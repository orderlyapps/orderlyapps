import { useState } from "react";
import { useAuthSession } from "@amodeo/proclaimer/feature/permission";
import { TextButton } from "@amodeo/proclaimer/ui/components/inputs/button/text/TextButton";
import { Space } from "@amodeo/proclaimer/ui/components/layout/space/Space";
import { SendModal } from "./components/send-modal/send-modal.tsx";
import { ReceiveModal } from "./components/receive-modal/receive-modal.tsx";
import { ExportModal } from "./components/export-modal/export-modal.tsx";
import { ImportModal } from "./components/import-modal/import-modal.tsx";

function AuthenticatedSharing() {
  const [send_open, setSendOpen] = useState(false);
  const [receive_open, setReceiveOpen] = useState(false);

  return (
    <>
      <TextButton label="Send" on_click={() => setSendOpen(true)} />
      <Space />
      <TextButton label="Receive" on_click={() => setReceiveOpen(true)} />
      <SendModal is_open={send_open} onClose={() => setSendOpen(false)} />
      <ReceiveModal is_open={receive_open} onClose={() => setReceiveOpen(false)} />
    </>
  );
}

export function DataSharingContent() {
  const session = useAuthSession();
  const [exportOpen, setExportOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const can_share = !!session && !session.user.is_anonymous;

  return (
    <>
      {session === undefined ? (
        <p role="status">Checking sign-in…</p>
      ) : can_share ? (
        <AuthenticatedSharing key={session.user.id} />
      ) : (
        <>
          <p>
            Sign in on both devices to send or receive data. File import and export do not require
            sign-in.
          </p>
          <TextButton label="Sign in to share data" routerLink="/settings/profile" />
        </>
      )}
      <Space />
      <TextButton label="Export" on_click={() => setExportOpen(true)} />
      <Space />
      <TextButton label="Import" on_click={() => setImportOpen(true)} />
      <ExportModal is_open={exportOpen} onClose={() => setExportOpen(false)} />
      <ImportModal is_open={importOpen} onClose={() => setImportOpen(false)} />
    </>
  );
}
