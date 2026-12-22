import { IonAvatar, IonList } from "@ionic/react";
import { useLiveQuery, eq } from "@tanstack/react-db";
import { publisherCollection } from "@amodeo/proclaimer/feature/publisher";
import { publisherLocalCollection } from "@amodeo/proclaimer/feature/publisher-local";
import { usePermissions } from "@amodeo/proclaimer/feature/permission";
import { Spinner } from "@amodeo/proclaimer/ui/components/display/spinner/Spinner";
import { Body } from "@amodeo/proclaimer/ui/components/display/text/body/Body";
import { NavItem } from "@amodeo/proclaimer/ui/components/navigation/nav-item/NavItem";
import { Space } from "@amodeo/proclaimer/ui/components/layout/space/Space";
import { PublisherPioneerSection } from "@amodeo/proclaimer/feature/regular-pioneer";
import { ContactSection } from "./components/contact-section/ContactSection.tsx";
import { DetailsSection } from "./components/details-section/DetailsSection.tsx";
import { ArchivePublisherButton } from "./components/archive-publisher-button/ArchivePublisherButton.tsx";
import { DownloadVcardButton } from "./components/download-vcf-button/DownloadVcardButton.tsx";

export function PublisherDetailsContent({
  publisher_id,
  reports_path,
  assignments_path,
  participation_path,
}: {
  publisher_id: string;
  reports_path?: string;
  assignments_path?: string;
  participation_path?: string;
}) {
  const { data: publisher_data, isLoading: publisher_loading } = useLiveQuery((q) =>
    q.from({ p: publisherCollection }).where(({ p }) => eq(p.id, publisher_id)),
  );
  const { data: local_data, isLoading: local_loading } = useLiveQuery((q) =>
    q.from({ pl: publisherLocalCollection }).where(({ pl }) => eq(pl.publisher_id, publisher_id)),
  );
  const { data: all_publishers } = useLiveQuery((q) => q.from({ p: publisherCollection }));
  const permissions = usePermissions();
  const can_edit =
    permissions.has_secretary || permissions.has_congregation_admin || permissions.is_super_admin;

  const publisher = publisher_data?.[0];
  const local = local_data?.[0];
  const photo = local?.photo?.[0];

  if (publisher_loading || local_loading) {
    return <Spinner />;
  }

  if (!publisher) {
    return (
      <div className="ion-padding ion-text-center">
        <Body color="medium">Publisher not found.</Body>
      </div>
    );
  }

  const show_nav = publisher.type !== "circuit_overseer";

  return (
    <>
      {photo && (
        <div style={{ display: "flex", justifyContent: "center", paddingTop: 24 }}>
          <IonAvatar style={{ width: 96, height: 96 }}>
            <img src={`data:${photo.mime_type};base64,${photo.data}`} alt={photo.label || ""} />
          </IonAvatar>
        </div>
      )}
      <ContactSection publisher_id={publisher_id} local={local} can_edit={can_edit} />
      <DetailsSection
        publisher={publisher}
        publishers={all_publishers ?? []}
        local={local}
        can_edit={can_edit}
      />
      <PublisherPioneerSection publisher_id={publisher_id} read_only={!can_edit} />
      <Space />
      <IonList>
        <ArchivePublisherButton
          publisher_id={publisher_id}
          archived_at={publisher.archived_at}
          read_only={!can_edit}
        />
        {show_nav && reports_path && (
          <NavItem
            label="Publisher Record"
            to={reports_path}
            lines="none"
            label_class="ion-text-end"
            color="medium"
            size="md"
          />
        )}
        {show_nav && assignments_path && (
          <NavItem
            label="Assignments"
            to={assignments_path}
            lines="none"
            label_class="ion-text-end"
            color="medium"
            size="md"
          />
        )}
        {show_nav && participation_path && (
          <NavItem
            label="Participation"
            to={participation_path}
            lines="none"
            label_class="ion-text-end"
            color="medium"
            size="md"
          />
        )}
      </IonList>
      <DownloadVcardButton publisher_id={publisher_id} />
    </>
  );
}
