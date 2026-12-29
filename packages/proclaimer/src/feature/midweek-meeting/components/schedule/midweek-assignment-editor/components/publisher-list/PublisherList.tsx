import { IonItem, IonLabel, IonList } from "@ionic/react";
import type { Publisher } from "@amodeo/proclaimer/feature/publisher";
import { Space } from "@amodeo/proclaimer/ui/components/layout/space/Space";
import type { PublisherStats } from "../midweek-publisher-selector/hooks/use-publisher-stats/use-publisher-stats.ts";
import type {
  GenderFilter,
  MidweekSortBy,
} from "../midweek-publisher-selector/hooks/use-selector-settings/use-selector-settings.ts";
import type { ParticipationType } from "../midweek-publisher-selector/utils/participation-type-map.ts";
import { eligiblePublishers } from "./utils/eligible-publishers.ts";
import { sortPublishers } from "./utils/sort-publishers.ts";
import { getAnyStatLabel, getThisStatLabel } from "./utils/get-stat-label.ts";
import { statsGridStyle } from "./utils/stats-grid-style.ts";
import { PublisherListItem } from "./components/publisher-list-item/PublisherListItem.tsx";

interface PublisherListProps {
  publishers: Publisher[];
  selected_id: string | undefined;
  on_select: (publisher_id: string) => void;
  stats: Map<string, PublisherStats>;
  gender: GenderFilter | null;
  participation_type: ParticipationType;
  participation_types: Map<string, Set<ParticipationType>>;
  publisher_ids_with_week_assignment?: Set<string>;
  sort_by: MidweekSortBy;
  match_reference?: Publisher | null;
}

export function PublisherList({
  publishers,
  selected_id,
  on_select,
  stats,
  gender,
  participation_type,
  participation_types,
  publisher_ids_with_week_assignment,
  sort_by,
  match_reference,
}: PublisherListProps) {
  const filtered_publishers = eligiblePublishers(
    publishers,
    participation_types,
    participation_type,
    gender,
    match_reference,
  );

  if (filtered_publishers.length === 0) {
    return (
      <IonList className="ion-margin" inset>
        <IonItem>
          <IonLabel color="medium">No publishers found.</IonLabel>
        </IonItem>
      </IonList>
    );
  }

  const sorted = sortPublishers(filtered_publishers, stats, sort_by);

  return (
    <>
      <IonList inset>
        <IonItem lines="none">
          <IonLabel>{filtered_publishers.length} publishers</IonLabel>
          <div
            slot="end"
            style={{
              ...statsGridStyle,
              color: "var(--ion-color-medium)",
              fontSize: 12,
            }}
          >
            <span>This</span>
            <span>Any</span>
          </div>
        </IonItem>
      </IonList>
      <IonList inset>
        {sorted.map((publisher, index) => (
          <PublisherListItem
            key={publisher.id ?? ""}
            publisher={publisher}
            selected={selected_id === publisher.id}
            this_stat_label={getThisStatLabel(publisher.id, stats) ?? "—"}
            any_stat_label={getAnyStatLabel(publisher.id, stats) ?? "—"}
            sort_by={sort_by}
            on_select={() => on_select(publisher.id ?? "")}
            has_week_assignment={
              publisher_ids_with_week_assignment?.has(publisher.id ?? "") ?? false
            }
            lines={index === sorted.length - 1 ? "none" : "inset"}
          />
        ))}
      </IonList>
      <Space size="2xl" />
    </>
  );
}
