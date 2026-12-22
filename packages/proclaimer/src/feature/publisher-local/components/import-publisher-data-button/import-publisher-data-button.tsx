import { useState } from "react";
import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonNote,
  IonSpinner,
  IonTitle,
  IonToolbar,
  useIonAlert,
} from "@ionic/react";
import { ResponsiveModal } from "@amodeo/proclaimer/ui/components/display/responsive-modal/ResponsiveModal";
import { CloseIconButton } from "@amodeo/proclaimer/ui/components/inputs/button/icon/close/CloseIconButton";
import { FileUploadButton } from "@amodeo/proclaimer/ui/components/inputs/file/FileUploadButton";
import { Space } from "@amodeo/proclaimer/ui/components/layout/space/Space";
import {
  importPublisherLocalRecords,
  parsePublisherLocalRecords,
  PUBLISHER_LOCAL_FILE_ACCEPT,
} from "@amodeo/proclaimer/database/rxdb/helper/publisherLocalExportImport";
import type { PublisherLocal } from "../../schemas/publisher-local.ts";
import {
  ImportPreviewList,
  usePublisherLocalImportPreview,
} from "../import-preview-list/import-preview-list.tsx";

export function ImportPublisherDataButton() {
  const [presentAlert] = useIonAlert();
  const [loading, setLoading] = useState(false);
  const [preview_records, set_preview_records] = useState<PublisherLocal[] | null>(null);
  const import_preview = usePublisherLocalImportPreview(preview_records);

  const handleFileSelect = (files: FileList) => {
    const file = files[0];
    if (!file) return;

    file
      .text()
      .then((text) => {
        const records = parsePublisherLocalRecords(text);
        set_preview_records(records);
      })
      .catch((err: unknown) => {
        void presentAlert({
          header: "Import Failed",
          message: err instanceof Error ? err.message : "Could not parse import file.",
          buttons: ["OK"],
        });
      });
  };

  function handleClose() {
    if (loading) return;
    set_preview_records(null);
  }

  async function handleConfirmImport() {
    if (!preview_records) return;
    setLoading(true);
    try {
      await importPublisherLocalRecords(preview_records, {
        excludedChangeKeys: import_preview.excluded_change_keys,
      });
      set_preview_records(null);
      void presentAlert({
        header: "Import Successful",
        message: "Publisher data has been imported successfully.",
        buttons: ["OK"],
      });
    } catch (err: unknown) {
      void presentAlert({
        header: "Import Failed",
        message: err instanceof Error ? err.message : "An unexpected error occurred.",
        buttons: ["OK"],
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <FileUploadButton
        label="Import Publisher Data"
        accept={PUBLISHER_LOCAL_FILE_ACCEPT}
        color="medium"
        fill="clear"
        expand="block"
        loading={loading}
        on_file_select={handleFileSelect}
      />
      <ResponsiveModal
        isOpen={preview_records !== null}
        onDidDismiss={handleClose}
        fullscreen={false}
      >
        <IonHeader>
          <IonToolbar>
            <IonTitle>Import Publisher Data</IonTitle>
            <IonButtons slot="end">
              <CloseIconButton on_click={handleClose} skip_confirmation />
            </IonButtons>
          </IonToolbar>
        </IonHeader>
        <IonContent className="ion-padding">
          <IonNote color="medium" style={{ display: "block", marginBottom: "0.75rem" }}>
            Review the differences against the confidential publisher data already on this device.
            Selected removals delete the corresponding local details.
          </IonNote>
          {import_preview.is_error && (
            <IonNote style={{ color: "var(--ion-color-danger)", display: "block" }}>
              Existing publisher data on this device could not be loaded, so the import preview is
              unavailable. Reload the app and try again.
            </IonNote>
          )}
          {preview_records && !import_preview.is_error && (
            <ImportPreviewList
              items={import_preview.items}
              excluded_change_keys={import_preview.excluded_change_keys}
              on_toggle_change={import_preview.toggleChange}
              on_select_all={import_preview.selectAll}
              on_deselect_all={import_preview.deselectAll}
            />
          )}
          <Space size="sm" />
          {!import_preview.is_error &&
            import_preview.items !== null &&
            import_preview.items.length > 0 && (
              <IonButton
                expand="block"
                onClick={() => void handleConfirmImport()}
                disabled={loading || !preview_records || import_preview.selected_change_count === 0}
              >
                {loading ? (
                  <>
                    <IonSpinner name="crescent" style={{ marginRight: 8 }} />
                    Importing…
                  </>
                ) : (
                  `Import ${import_preview.selected_change_count} change${import_preview.selected_change_count !== 1 ? "s" : ""}`
                )}
              </IonButton>
            )}
        </IonContent>
      </ResponsiveModal>
    </>
  );
}
