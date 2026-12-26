import { IonButton, IonSpinner } from "@ionic/react";
import { pdf } from "@react-pdf/renderer";
import type React from "react";
import { useState } from "react";
import { ContactsPdfDocument } from "./components/contacts-pdf-document/contacts-pdf-document.tsx";
import { useContactsForExport } from "./hooks/use-contacts-for-export/use-contacts-for-export.ts";
import type { ContactsExportFilter } from "./types.ts";
import { Body } from "@amodeo/proclaimer/ui/components/display/text/body/Body";
import { Spinner } from "@amodeo/proclaimer/ui/components/display/spinner/Spinner";

const VARIANT_DEFAULTS: Record<
  ContactsExportFilter,
  { title: string; filename: string; label?: string }
> = {
  active: {
    title: "Elder Contact List",
    filename: "elder-contact-list",
  },
  inactive: {
    title: "Inactive Publisher Contact List",
    filename: "inactive-publisher-contact-list",
    label: "Inactive Publishers",
  },
  removed: {
    title: "Removed Publisher Contact List",
    filename: "removed-publisher-contact-list",
    label: "Removed Publishers",
  },
};

interface DownloadContactsPdfButtonProps {
  variant?: ContactsExportFilter;
  title?: string;
  subtitle?: string;
  filename?: string;
  label?: string;
}

export const DownloadContactsPdfButton: React.FC<DownloadContactsPdfButtonProps> = ({
  variant = "active",
  title,
  subtitle,
  filename,
  label,
}) => {
  const defaults = VARIANT_DEFAULTS[variant];
  const resolvedTitle = title ?? defaults.title;
  const resolvedFilename = filename ?? defaults.filename;
  const resolvedLabel = label ?? defaults.label;

  const { data: contacts, isLoading, error } = useContactsForExport(variant);
  const [isGenerating, setIsGenerating] = useState(false);

  const handleDownload = async () => {
    if (contacts.length === 0) return;

    setIsGenerating(true);

    try {
      const pdfDocument = (
        <ContactsPdfDocument contacts={contacts} title={resolvedTitle} subtitle={subtitle} />
      );

      const blob = await pdf(pdfDocument).toBlob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${resolvedFilename}.pdf`;
      document.body.appendChild(link);
      try {
        link.click();
      } finally {
        document.body.removeChild(link);
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
    } catch (err) {
      console.error("Failed to generate PDF:", err);
    } finally {
      setIsGenerating(false);
    }
  };

  if (error) {
    return (
      <Body color="danger">
        Unable to load contact data{resolvedLabel ? ` for ${resolvedLabel}` : ""} for export:{" "}
        {error.message}
      </Body>
    );
  }

  if (isLoading) {
    return <Spinner />;
  }

  if (contacts.length === 0) {
    return (
      <Body>
        {resolvedLabel ? `No records found for ${resolvedLabel}.` : "No records found to export."}
      </Body>
    );
  }

  return (
    <>
      <IonButton
        expand="block"
        fill="outline"
        onClick={handleDownload}
        disabled={isGenerating}
        className="ion-margin"
      >
        {isGenerating ? (
          <>
            <IonSpinner name="crescent" style={{ marginRight: "8px" }} />
            Generating PDF...
          </>
        ) : resolvedLabel ? (
          `Export ${resolvedLabel} (${contacts.length}) to PDF`
        ) : (
          `Export ${contacts.length} Records to PDF`
        )}
      </IonButton>
    </>
  );
};
