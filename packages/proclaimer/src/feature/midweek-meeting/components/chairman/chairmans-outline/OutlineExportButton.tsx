import { useState } from "react";
import { IonButton, useIonActionSheet, useIonLoading, useIonToast } from "@ionic/react";
import type { MeetingProgram } from "../../schedule/midweek-schedule/types.ts";
import type { Publisher } from "@amodeo/proclaimer/feature/publisher";
import {
  chairmanScheduleFilename,
  type NextWeekSchoolPublishersGroup,
} from "./chairmanSchedule.ts";

type FileFormat = "pdf" | "docx";

export function OutlineExportButton({
  week_id,
  program,
  publishers,
  next_week_school_groups,
}: {
  week_id: string;
  program: MeetingProgram;
  publishers: Publisher[];
  next_week_school_groups: NextWeekSchoolPublishersGroup[];
}) {
  const [presentActionSheet] = useIonActionSheet();
  const [presentLoading, dismissLoading] = useIonLoading();
  const [presentToast] = useIonToast();
  const [is_exporting, setIsExporting] = useState(false);

  async function exportOutline(file_format: FileFormat, share: boolean) {
    if (is_exporting) return;
    setIsExporting(true);
    let loading_presented = false;
    try {
      await presentLoading("Preparing file…", undefined, "crescent");
      loading_presented = true;
      const { buildOutlineDocument, createOutlineBlob } = await import("./outlineDocument.tsx");
      const outline = buildOutlineDocument(week_id, program, publishers, next_week_school_groups);
      const blob = await createOutlineBlob(outline, file_format);
      const file_name = chairmanScheduleFilename(outline, file_format);
      const file = new File([blob], file_name, {
        type:
          file_format === "pdf"
            ? "application/pdf"
            : "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      });
      if (share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: file_name });
      } else {
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = file_name;
        document.body.appendChild(link);
        try {
          link.click();
        } finally {
          link.remove();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
        }
      }
    } catch (error) {
      if (!(error instanceof Error && error.name === "AbortError")) {
        await presentToast({
          message: "Failed to export file",
          duration: 3000,
          position: "bottom",
          color: "danger",
        });
      }
    } finally {
      if (loading_presented) await dismissLoading();
      setIsExporting(false);
    }
  }

  function openTools() {
    const exportButton = (file_format: FileFormat, label: string, share: boolean) => ({
      text: `${share ? "Share" : "Download"} ${label}`,
      handler: () => {
        void exportOutline(file_format, share);
      },
    });
    void presentActionSheet({
      header: "Export Outline",
      buttons: [
        exportButton("pdf", "PDF", true),
        exportButton("pdf", "PDF", false),
        exportButton("docx", "Word Document", true),
        exportButton("docx", "Word Document", false),
        { text: "Cancel", role: "cancel" },
      ],
    });
  }

  return (
    <div style={{ padding: "10px 20px 20px" }}>
      <IonButton expand="block" size="large" disabled={is_exporting} onClick={openTools}>
        Export Outline
      </IonButton>
    </div>
  );
}
