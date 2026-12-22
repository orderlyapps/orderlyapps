import { useLiveQuery } from "@tanstack/react-db";
import { useLocation } from "react-router-dom";
import { IonItem, IonList } from "@ionic/react";
import { publisherCollection } from "@amodeo/proclaimer/feature/publisher";
import { MultiColumnList } from "@amodeo/proclaimer/ui/components/display/multi-column-list/MultiColumnList";
import { Spinner } from "@amodeo/proclaimer/ui/components/display/spinner/Spinner";
import { Body } from "@amodeo/proclaimer/ui/components/display/text/body/Body";
import { getStoredCongregation } from "@amodeo/proclaimer/feature/congregation";
import { getPublisherDisplayName } from "@amodeo/proclaimer/feature/publisher";
import { usePermissions } from "@amodeo/proclaimer/feature/permission";
import { defaultPresets, DEFAULT_PRESET_ID } from "@amodeo/proclaimer/feature/secretary";
import { filterPublishers } from "@amodeo/proclaimer/feature/secretary";

export function AllPublishersContent({ searchTerm }: { searchTerm: string }) {
  const { has_elder, has_congregation_admin, is_super_admin } = usePermissions();
  const can_view_details = has_elder || has_congregation_admin || is_super_admin;
  const location = useLocation();
  const congregation_id = getStoredCongregation()?.id;

  const { data, isLoading } = useLiveQuery((q) =>
    q.from({ p: publisherCollection }).orderBy(({ p }) => p.last_name),
  );

  if (isLoading) {
    return <Spinner />;
  }

  const default_filter =
    defaultPresets.find((preset) => preset.id === DEFAULT_PRESET_ID)?.filter ??
    defaultPresets[0].filter;

  const publishers = filterPublishers(
    (data ?? []).filter((p) => p.congregation_id === congregation_id),
    default_filter,
  ).filter((p) => getPublisherDisplayName(p).toLowerCase().includes(searchTerm.toLowerCase()));

  const detail_path = location.pathname.startsWith("/home")
    ? "/home/secretary/publishers"
    : "/publishers/all";

  return (
    <>
      <IonItem lines="none">
        <div slot="end">
          <Body color="medium">{publishers.length}</Body>
        </div>
      </IonItem>

      {publishers.length === 0 ? (
        <div className="ion-padding ion-text-center">
          <Body color="medium">
            {searchTerm ? `No publishers matching "${searchTerm}"` : "No publishers found."}
          </Body>
        </div>
      ) : (
        <IonList>
          <MultiColumnList
            items={publishers}
            get_id={(p) => p.id ?? ""}
            gap="sm"
            render_item={(p) => (
              <IonItem
                button={can_view_details}
                routerLink={can_view_details ? `${detail_path}/${p.id}` : undefined}
              >
                {getPublisherDisplayName(p)}
              </IonItem>
            )}
          />
        </IonList>
      )}
    </>
  );
}
