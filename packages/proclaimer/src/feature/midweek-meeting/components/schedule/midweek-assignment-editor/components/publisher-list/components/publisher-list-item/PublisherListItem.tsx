import { IonItem, IonLabel } from "@ionic/react";
import type { Publisher } from "../../../../../../../../publisher/schemas/publisher.ts";
import { getPublisherDisplayName } from "../../../../../../../../publisher/utils/publisher-name.ts";
import type { MidweekSortBy } from "../../../midweek-publisher-selector/hooks/use-selector-settings/use-selector-settings.ts";
import { statsGridStyle } from "../../utils/stats-grid-style.ts";

interface PublisherListItemProps {
  publisher: Publisher;
  selected: boolean;
  this_stat_label: string;
  any_stat_label: string;
  sort_by: MidweekSortBy;
  on_select: () => void;
  has_week_assignment: boolean;
  lines?: "none" | "inset";
}

export function PublisherListItem({
  publisher,
  selected,
  this_stat_label,
  any_stat_label,
  sort_by,
  on_select,
  has_week_assignment,
  lines,
}: PublisherListItemProps) {
  return (
    <IonItem button detail={false} lines={lines} onClick={on_select}>
      <IonLabel
        color={selected ? "primary" : has_week_assignment ? "warning" : undefined}
        style={selected ? { fontSize: 17, fontWeight: 700 } : undefined}
      >
        {getPublisherDisplayName(publisher)}
      </IonLabel>
      <div slot="end" style={{ ...statsGridStyle, fontSize: 14 }}>
        <span style={{ fontWeight: sort_by === "same_type" ? 700 : undefined }}>
          {this_stat_label}
        </span>
        <span style={{ fontWeight: sort_by !== "same_type" ? 700 : undefined }}>
          {any_stat_label}
        </span>
      </div>
    </IonItem>
  );
}
