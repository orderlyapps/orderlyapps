import { useState } from "react";
import { IonButton, IonIcon } from "@ionic/react";
import { downloadOutline } from "ionicons/icons";
import { TextButton } from "@amodeo/proclaimer/ui/components/inputs/button/text/TextButton";
import { AvPdfExportModal } from "./AvPdfExportModal.tsx";

type AvPdfExportButtonProps = {
  icon_only?: boolean;
};

export function AvPdfExportButton({ icon_only = false }: AvPdfExportButtonProps) {
  const [is_modal_open, set_is_modal_open] = useState(false);

  return (
    <>
      {icon_only ? (
        <IonButton
          fill="clear"
          aria-label="Download audio and video schedule"
          title="Download audio and video schedule"
          onClick={() => set_is_modal_open(true)}
        >
          <IonIcon slot="icon-only" icon={downloadOutline} />
        </IonButton>
      ) : (
        <TextButton label="Export to PDF" on_click={() => set_is_modal_open(true)} />
      )}
      <AvPdfExportModal is_open={is_modal_open} on_dismiss={() => set_is_modal_open(false)} />
    </>
  );
}
