import { useEffect, useRef, useState, type ReactNode } from "react";
import { useLiveQuery } from "@tanstack/react-db";
import {
  IonActionSheet,
  IonCheckbox,
  IonItem,
  IonLabel,
  IonList,
  IonNote,
  IonSegment,
  IonSegmentButton,
  IonSpinner,
  useIonAlert,
} from "@ionic/react";
import { useAuthSession } from "@amodeo/proclaimer/feature/permission";
import {
  getPublisherDisplayName,
  publisherCollection,
  type Publisher,
} from "@amodeo/proclaimer/feature/publisher";
import { suburbCollection, streetCollection } from "@amodeo/proclaimer/feature/territory";
import { TextButton } from "@amodeo/proclaimer/ui/components/inputs/button/text/TextButton";
import { Space } from "@amodeo/proclaimer/ui/components/layout/space/Space";
import { downloadBlob, shareFileBlob } from "@amodeo/proclaimer/util/shareFile";
import { downloadOutline, gridOutline, shareOutline } from "ionicons/icons";
import {
  buildPublisherLocalCsv,
  createPublisherLocalExporter,
  generateCsvFilename,
  generateExportFilename,
  importPublisherLocalRecords,
  loadPublisherLocalRecordsForExport,
  OPTIONAL_PUBLISHER_EXPORT_FIELDS,
  type OptionalPublisherExportField,
  parsePublisherLocalRecords,
  PUBLISHER_LOCAL_FILE_ACCEPT,
} from "@amodeo/proclaimer/database/rxdb/helper/publisherLocalExportImport";
import type { PublisherLocal } from "@amodeo/proclaimer/feature/publisher-local";
import {
  ImportPreviewList,
  usePublisherLocalImportPreview,
} from "../import-preview-list/import-preview-list.tsx";
import { SendModal } from "./components/send-modal/send-modal.tsx";
import { ReceiveModal } from "./components/receive-modal/receive-modal.tsx";

type TransferSegment = "import" | "export";

// Buttons cap themselves at this width (see TextButton) — the segment and
// the selection list use the same cap so every control lines up on desktop
// instead of stretching across the full content width.
const CONTROL_MAX_WIDTH = 360;

const EXPORT_FIELD_LABELS: Record<OptionalPublisherExportField, string> = {
  phone: "Phone numbers",
  address: "Addresses",
  email: "Email addresses",
  emergency_contact: "Emergency contacts",
  photo: "Photos",
  birth_date: "Birth dates",
  baptism_date: "Baptism dates",
};

export function DataSharingContent() {
  const [presentAlert] = useIonAlert();
  const file_input_ref = useRef<HTMLInputElement>(null);
  const selected_file_ref = useRef<File | null>(null);
  const [segment, setSegment] = useState<TransferSegment>("import");
  const [send_open, setSendOpen] = useState(false);
  const [receive_open, setReceiveOpen] = useState(false);
  const [export_action_sheet_open, setExportActionSheetOpen] = useState(false);

  const [file_name, setFileName] = useState<string | null>(null);
  const [reading_file, setReadingFile] = useState(false);
  const [parsed_records, setParsedRecords] = useState<PublisherLocal[] | null>(null);
  const [importing, setImporting] = useState(false);
  const [imported, setImported] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [selected_export_fields, setSelectedExportFields] = useState<
    ReadonlySet<OptionalPublisherExportField>
  >(new Set(OPTIONAL_PUBLISHER_EXPORT_FIELDS));
  const [export_file, setExportFile] = useState<Blob | null>(null);
  const [export_file_loading, setExportFileLoading] = useState(false);
  const [export_result, setExportResult] = useState<string | null>(null);
  const [export_error, setExportError] = useState<string | null>(null);

  const session = useAuthSession();
  const can_share = !!session && !session.user.is_anonymous;
  const import_preview = usePublisherLocalImportPreview(parsed_records);

  // Lookup data for the CSV export — publisher names and territory names make
  // the spreadsheet readable; the local records themselves stay authoritative.
  const publishers_query = useLiveQuery((q) => q.from({ p: publisherCollection }), []);
  const suburbs_query = useLiveQuery((q) => q.from({ s: suburbCollection }), []);
  const streets_query = useLiveQuery((q) => q.from({ st: streetCollection }), []);

  // An open sharing session belongs to the signed-in user — signing out
  // mid-transfer must close it, and it must not reopen on the next sign-in.
  useEffect(() => {
    if (can_share) return;
    setSendOpen(false);
    setReceiveOpen(false);
  }, [can_share]);

  useEffect(() => {
    if (segment !== "export") {
      setExportFile(null);
      setExportFileLoading(false);
      return;
    }
    let cancelled = false;
    setExportFile(null);
    setExportFileLoading(true);
    setExportError(null);
    void (async () => {
      try {
        const exporter = createPublisherLocalExporter([...selected_export_fields]);
        const blob = await exporter();
        if (!cancelled) setExportFile(blob);
      } catch (err) {
        if (!cancelled) {
          setExportError(err instanceof Error ? err.message : "Export failed");
        }
      } finally {
        if (!cancelled) setExportFileLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [segment, selected_export_fields]);

  // Shared entry point for file and WebRTC sources — both feed the same
  // preview flow, so received data gets the same review UX.
  function startImportReview(records: PublisherLocal[], source_label: string) {
    setFileName(source_label);
    setError(null);
    setImported(false);
    setParsedRecords(records);
  }

  function handleReceivedRecords(records: PublisherLocal[]) {
    // Invalidate any in-flight file read so it can't overwrite the preview.
    selected_file_ref.current = null;
    setReadingFile(false);
    startImportReview(records, "Data received from connected device");
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    // Clearing the input lets the user re-select the same file (e.g. to retry
    // after a failed import), which would otherwise not fire a change event.
    e.target.value = "";
    if (!file) return;
    selected_file_ref.current = file;
    setFileName(file.name);
    setReadingFile(true);
    setError(null);
    setImported(false);
    setParsedRecords(null);

    const reader = new FileReader();
    reader.onload = () => {
      // Ignore a stale read if a different file has since been selected.
      if (selected_file_ref.current !== file) return;
      setReadingFile(false);
      try {
        const records = parsePublisherLocalRecords(reader.result as string);
        startImportReview(records, file.name);
      } catch {
        setError("Could not parse file. Make sure it is a valid export file.");
      }
    };
    reader.onerror = () => {
      if (selected_file_ref.current !== file) return;
      setReadingFile(false);
      setError("Failed to read file");
    };
    try {
      reader.readAsText(file);
    } catch {
      // A synchronous throw (e.g. a detached File) never fires onerror — reset
      // state so the loading indicator doesn't spin forever.
      setReadingFile(false);
      setError("Failed to read file");
    }
  }

  function handleImport() {
    if (!parsed_records || parsed_records.length === 0 || !import_preview.items?.length) return;
    if (import_preview.selected_change_count === 0) return;
    const removal_message =
      import_preview.selected_removal_count > 0
        ? ` This includes removing ${import_preview.selected_removal_count} detail${import_preview.selected_removal_count !== 1 ? "s" : ""} from this device.`
        : "";
    void presentAlert({
      header: "Import Data",
      message: `Apply the ${import_preview.selected_change_count} selected change${import_preview.selected_change_count !== 1 ? "s" : ""}?${removal_message}`,
      buttons: [
        { text: "Cancel", role: "cancel" },
        { text: "Import", role: "confirm", handler: () => void doImport() },
      ],
    });
  }

  async function doImport() {
    if (!parsed_records || parsed_records.length === 0) return;
    setImporting(true);
    setError(null);
    try {
      await importPublisherLocalRecords(parsed_records, {
        excludedChangeKeys: import_preview.excluded_change_keys,
      });
      setImported(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Import failed");
    } finally {
      setImporting(false);
    }
  }

  function handleToggleExportField(field: OptionalPublisherExportField, checked: boolean) {
    setSelectedExportFields((current) => {
      const next = new Set(current);
      if (checked) {
        next.add(field);
      } else {
        next.delete(field);
      }
      return next;
    });
    // The selection no longer matches a previously exported file.
    setExportResult(null);
  }

  function handleExportFile(action: "download" | "share") {
    if (!export_file || export_file_loading) return;
    setExportError(null);
    setExportResult(null);
    const filename = generateExportFilename();
    if (action === "share") {
      void shareFileBlob(export_file, filename, "Publisher data", `${filename}.txt`)
        .then(() => setExportResult("Publisher data file is ready."))
        .catch((err) => {
          if (!(err instanceof Error && err.name === "AbortError")) {
            setExportError(err instanceof Error ? err.message : "Export failed");
          }
        });
    } else {
      downloadBlob(export_file, filename);
      setExportResult("Exported publisher data to file.");
    }
  }

  async function handleExportCsv() {
    setExportError(null);
    setExportResult(null);
    try {
      const records = await loadPublisherLocalRecordsForExport();
      const publisher_names = new Map(
        ((publishers_query.data ?? []) as Publisher[])
          .filter((publisher) => publisher.id)
          .map((publisher) => [
            publisher.id as string,
            getPublisherDisplayName(publisher, "last_first_middle"),
          ]),
      );
      const csv = buildPublisherLocalCsv(records, [...selected_export_fields], {
        publisherNames: publisher_names,
        suburbs: (suburbs_query.data ?? []) as { id?: string; name: string }[],
        streets: (streets_query.data ?? []) as { id?: string; name: string }[],
      });
      downloadBlob(new Blob([csv], { type: "text/csv" }), generateCsvFilename());
      setExportResult("Exported publisher data to CSV.");
    } catch (err) {
      setExportError(err instanceof Error ? err.message : "Export failed");
    }
  }

  // WebRTC transfer requires sign-in on both devices; until the session
  // resolves we don't know whether the button can be offered at all.
  function renderShareControl(button: ReactNode) {
    if (session === undefined) {
      return (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
          }}
        >
          <IonSpinner name="crescent" />
          <IonNote color="medium">Checking sign-in…</IonNote>
        </div>
      );
    }
    if (!can_share) {
      return (
        <>
          <IonNote color="medium" style={{ display: "block" }}>
            Sign in on both devices to transfer data directly between them.
          </IonNote>
          <Space size="sm" />
          <TextButton label="Sign in to share data" routerLink="/settings/profile" />
        </>
      );
    }
    return button;
  }

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "1.25rem",
        textAlign: "center",
      }}
    >
      <IonSegment
        value={segment}
        onIonChange={(event) => setSegment(event.detail.value as TransferSegment)}
        style={{ width: "100%", maxWidth: CONTROL_MAX_WIDTH, margin: "0 auto" }}
      >
        <IonSegmentButton value="import">
          <IonLabel>Import</IonLabel>
        </IonSegmentButton>
        <IonSegmentButton value="export">
          <IonLabel>Export</IonLabel>
        </IonSegmentButton>
      </IonSegment>

      {segment === "export" && (
        <>
          <IonNote color="medium" style={{ display: "block" }}>
            Choose which details to include.
          </IonNote>
          <IonList style={{ width: "100%", maxWidth: CONTROL_MAX_WIDTH, margin: "0 auto" }}>
            {OPTIONAL_PUBLISHER_EXPORT_FIELDS.map((field) => (
              <IonItem key={field} lines="none">
                <IonCheckbox
                  slot="end"
                  checked={selected_export_fields.has(field)}
                  onIonChange={(event) => handleToggleExportField(field, event.detail.checked)}
                />
                <IonLabel>{EXPORT_FIELD_LABELS[field]}</IonLabel>
              </IonItem>
            ))}
          </IonList>
          <TextButton
            label={export_file_loading ? "Preparing export…" : "Export file"}
            fill="outline"
            disabled={export_file_loading || !export_file}
            on_click={() => setExportActionSheetOpen(true)}
          />
          {renderShareControl(
            <TextButton
              label="Send to another device"
              fill="outline"
              on_click={() => setSendOpen(true)}
            />,
          )}
          {export_result && (
            <IonNote style={{ color: "var(--ion-color-success)", display: "block" }}>
              {export_result}
            </IonNote>
          )}
          {export_error && (
            <IonNote style={{ color: "var(--ion-color-danger)", display: "block" }}>
              {export_error}
            </IonNote>
          )}
        </>
      )}

      {segment === "import" && (
        <>
          {renderShareControl(
            <TextButton
              label="Receive from another device"
              fill="outline"
              on_click={() => setReceiveOpen(true)}
            />,
          )}
          <IonNote color="medium" style={{ display: "block" }}>
            Or import publisher data from a file.
          </IonNote>
          <input
            ref={file_input_ref}
            type="file"
            accept={PUBLISHER_LOCAL_FILE_ACCEPT}
            onChange={handleFileChange}
            style={{ display: "none" }}
          />
          <TextButton
            label="Select file"
            fill="outline"
            on_click={() => file_input_ref.current?.click()}
          />
          {file_name && (
            <IonNote color="medium" style={{ display: "block" }}>
              {file_name}
            </IonNote>
          )}
          {reading_file && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
              }}
            >
              <IonSpinner name="crescent" />
              <IonNote color="medium">Reading file…</IonNote>
            </div>
          )}
          {error && (
            <IonNote style={{ color: "var(--ion-color-danger)", display: "block" }}>
              {error}
            </IonNote>
          )}
          {import_preview.is_error && (
            <IonNote style={{ color: "var(--ion-color-danger)", display: "block" }}>
              Existing publisher data on this device could not be loaded, so the import preview is
              unavailable. Reload the app and try again.
            </IonNote>
          )}
          {parsed_records && !imported && !import_preview.is_error && (
            <>
              {import_preview.items !== null && import_preview.items.length > 0 && (
                <TextButton
                  label={
                    importing
                      ? "Importing…"
                      : `Import ${import_preview.selected_change_count} change${import_preview.selected_change_count !== 1 ? "s" : ""}`
                  }
                  disabled={importing || import_preview.selected_change_count === 0}
                  on_click={handleImport}
                />
              )}
              <div style={{ textAlign: "left" }}>
                <ImportPreviewList
                  items={import_preview.items}
                  excluded_change_keys={import_preview.excluded_change_keys}
                  on_toggle_change={import_preview.toggleChange}
                  on_select_all={import_preview.selectAll}
                  on_deselect_all={import_preview.deselectAll}
                />
              </div>
            </>
          )}
          {imported && (
            <IonNote style={{ color: "var(--ion-color-success)", display: "block" }}>
              Import complete. Selected changes were applied.
            </IonNote>
          )}
        </>
      )}

      <IonActionSheet
        isOpen={export_action_sheet_open}
        header="Export publisher data"
        buttons={[
          {
            text: "Download file",
            icon: downloadOutline,
            handler: () => handleExportFile("download"),
          },
          {
            text: "Download CSV",
            icon: gridOutline,
            handler: () => void handleExportCsv(),
          },
          {
            text: "Share",
            icon: shareOutline,
            handler: () => handleExportFile("share"),
          },
          { text: "Cancel", role: "cancel" },
        ]}
        onDidDismiss={() => setExportActionSheetOpen(false)}
      />
      <SendModal
        is_open={send_open}
        onClose={() => setSendOpen(false)}
        optional_fields={[...selected_export_fields]}
      />
      <ReceiveModal
        is_open={receive_open}
        onClose={() => setReceiveOpen(false)}
        on_records={handleReceivedRecords}
      />
    </div>
  );
}
