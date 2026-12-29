import { useState } from "react";
import {
  IonContent,
  IonHeader,
  IonTitle,
  IonToolbar,
  IonButtons,
  IonButton,
  IonIcon,
} from "@ionic/react";
import { downloadOutline } from "ionicons/icons";
import { pdf } from "@react-pdf/renderer";
import { useLiveQuery } from "@tanstack/react-db";
import { TextButton } from "@amodeo/proclaimer/ui/components/inputs/button/text/TextButton";
import { Body } from "@amodeo/proclaimer/ui/components/display/text/body/Body";
import { ResponsiveModal } from "@amodeo/proclaimer/ui/components/display/responsive-modal/ResponsiveModal";
import { CloseIconButton } from "@amodeo/proclaimer/ui/components/inputs/button/icon/close/CloseIconButton";
import { Space } from "@amodeo/proclaimer/ui/components/layout/space/Space";
import {
  publisherCollection,
  useStoredPublisher,
  getPublisherDisplayName,
  isArchived,
  isRemoved,
} from "@amodeo/proclaimer/feature/publisher";
import type { Publisher } from "@amodeo/proclaimer/feature/publisher";
import { useStoredCongregation } from "@amodeo/proclaimer/feature/congregation";
import { useAssignmentPdfData } from "../../hooks/use-assignment-pdf-data.ts";
import { AssignmentsPdf } from "../assignments-pdf/AssignmentsPdf.tsx";

type AssignmentsPdfDownloadButtonProps = {
  icon_only?: boolean;
};

const sanitize_filename = (value: string): string =>
  value.replace(/[^a-z0-9]+/gi, "-").replace(/^-+|-+$/g, "") || "Assignments";

export function AssignmentsPdfDownloadButton({
  icon_only = false,
}: AssignmentsPdfDownloadButtonProps) {
  const [is_modal_open, set_is_modal_open] = useState(false);
  const [generating_scope, set_generating_scope] = useState<"me" | "family" | null>(null);
  const [error_message, set_error_message] = useState<string | null>(null);

  const publisher = useStoredPublisher();
  const congregation = useStoredCongregation();

  const { data: publishers } = useLiveQuery(
    (q) => (is_modal_open ? q.from({ p: publisherCollection }) : undefined),
    [is_modal_open],
  );

  const publisher_list = (publishers as Publisher[] | undefined) ?? [];
  const congregation_id = congregation?.id;

  const family_id = publisher?.family_id ?? null;
  const family_publishers =
    family_id && congregation_id
      ? publisher_list.filter(
          (p) =>
            p.id &&
            p.congregation_id === congregation_id &&
            p.family_id === family_id &&
            !isArchived(p) &&
            !isRemoved(p),
        )
      : [];

  const family_head = family_publishers.find((p) => p.id === family_id) ?? null;
  const family_label = family_head
    ? `${getPublisherDisplayName(family_head, "first_last")} Family`
    : "Family";

  const me_group_names =
    publisher?.group_id && publisher.id
      ? { [publisher.group_id]: getPublisherDisplayName(publisher, "first_last") }
      : {};

  const family_group_names: Record<string, string> = {};
  {
    const names: Record<string, string[]> = {};
    for (const p of family_publishers) {
      if (!p.group_id || !p.id) continue;
      const name = getPublisherDisplayName(p, "first_last");
      names[p.group_id] = [...(names[p.group_id] ?? []), name];
    }
    for (const [group_id, list] of Object.entries(names)) {
      family_group_names[group_id] = list.join(", ");
    }
  }

  const me_ids = publisher?.id ? [publisher.id] : [];
  const me_groups = publisher?.group_id ? [publisher.group_id] : [];
  const family_ids = family_publishers.map((p) => p.id ?? "").filter(Boolean);
  const family_groups = [
    ...new Set(family_publishers.map((p) => p.group_id).filter(Boolean)),
  ] as string[];

  const me_data = useAssignmentPdfData({
    publisher_ids: me_ids,
    group_ids: me_groups,
    group_member_names: me_group_names,
    enabled: is_modal_open,
  });

  const family_data = useAssignmentPdfData({
    publisher_ids: family_ids,
    group_ids: family_groups,
    group_member_names: family_group_names,
    enabled: is_modal_open,
  });

  const trigger = icon_only ? (
    <IonButton
      fill="clear"
      aria-label="Download assignments"
      title="Download assignments"
      onClick={() => set_is_modal_open(true)}
    >
      <IonIcon slot="icon-only" icon={downloadOutline} />
    </IonButton>
  ) : (
    <TextButton label="Assignments" on_click={() => set_is_modal_open(true)} />
  );

  const download = async (scope: "me" | "family") => {
    const data = scope === "me" ? me_data : family_data;
    set_generating_scope(scope);
    set_error_message(null);
    try {
      const is_family = scope === "family";
      const person_name = publisher ? getPublisherDisplayName(publisher, "first_last") : "";
      const title = is_family ? `${family_label} Assignments` : "My Assignments";
      const subtitle = is_family
        ? `Upcoming assignments and events for ${family_label}`
        : person_name
          ? `Upcoming assignments and events for ${person_name}`
          : "Upcoming assignments and events";
      const file_name = is_family
        ? `${sanitize_filename(family_label)}-Assignments.pdf`
        : `${sanitize_filename(person_name || "My")}-Assignments.pdf`;

      const blob = await pdf(
        <AssignmentsPdf
          title={title}
          subtitle={subtitle}
          entries={data.entries}
          event_groups={data.event_groups}
          show_publisher={is_family}
        />,
      ).toBlob();

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = file_name;
      document.body.appendChild(link);
      try {
        link.click();
      } finally {
        document.body.removeChild(link);
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
    } catch {
      set_error_message("Failed to generate PDF. Please try again.");
    } finally {
      set_generating_scope(null);
    }
  };

  const can_download_me = Boolean(publisher?.id && congregation_id);
  const can_download_family = family_publishers.length > 0;

  return (
    <>
      {trigger}

      <ResponsiveModal
        isOpen={is_modal_open}
        onDidDismiss={() => {
          set_is_modal_open(false);
          set_error_message(null);
        }}
        fullscreen={false}
      >
        <IonHeader>
          <IonToolbar>
            <IonButtons slot="start">
              <CloseIconButton on_click={() => set_is_modal_open(false)} skip_confirmation />
            </IonButtons>
            <IonTitle>Download Assignments</IonTitle>
          </IonToolbar>
        </IonHeader>
        <IonContent className="ion-padding">
          <Body>
            Download a PDF of all upcoming midweek, weekend, speaker, cleaning and AV assignments,
            plus upcoming events.
          </Body>

          <Space />

          {error_message && (
            <p
              style={{ color: "var(--ion-color-danger)", fontSize: "0.875rem", margin: "0.5rem 0" }}
            >
              {error_message}
            </p>
          )}

          <TextButton
            expand="block"
            disabled={generating_scope !== null || me_data.is_loading || !can_download_me}
            on_click={() => void download("me")}
            label={
              generating_scope === "me"
                ? "Generating..."
                : me_data.is_loading
                  ? "Loading assignments..."
                  : "My Assignments"
            }
          />

          <Space />

          <TextButton
            expand="block"
            fill="outline"
            disabled={generating_scope !== null || family_data.is_loading || !can_download_family}
            on_click={() => void download("family")}
            label={
              generating_scope === "family"
                ? "Generating..."
                : family_data.is_loading
                  ? "Loading assignments..."
                  : `Family Assignments (${family_label})`
            }
          />
        </IonContent>
      </ResponsiveModal>
    </>
  );
}
