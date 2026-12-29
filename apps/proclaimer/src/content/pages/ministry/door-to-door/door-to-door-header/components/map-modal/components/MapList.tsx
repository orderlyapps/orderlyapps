import { IonList } from "@ionic/react";
import { useLiveQuery } from "@tanstack/react-db";
import { useMapsList } from "../hooks/useMapsList";
import { mapLogCollection } from "@amodeo/proclaimer/feature/territory";
import { mapTagAssignmentCollection } from "@amodeo/proclaimer/feature/territory";
import { MapListItem } from "./map-list-item/MapListItem";
import type { MapRow } from "@amodeo/proclaimer/feature/territory";
import type { MapLogRow } from "@amodeo/proclaimer/feature/territory";
import type { MapTagAssignmentRow } from "@amodeo/proclaimer/feature/territory";
import type { MinistryMapFilters, MinistryMapSortOrder } from "../hooks/types";
import { normalizeMapSearchText } from "../utils/mapSearch";

interface MapListProps {
  onMapSelect: (map: MapRow) => void;
  onPreviewImage: (url: string) => void;
  search_query: string;
  filter: MinistryMapFilters;
  sort_order: MinistryMapSortOrder;
  include_all_maps?: boolean;
}

export function MapList({
  onMapSelect,
  onPreviewImage,
  search_query,
  filter,
  sort_order,
  include_all_maps = false,
}: MapListProps) {
  const maps = useMapsList(include_all_maps);
  const { data: logs_data } = useLiveQuery((q) => q.from({ l: mapLogCollection }));
  const { data: assignments_data } = useLiveQuery((q) => q.from({ a: mapTagAssignmentCollection }));

  const all_logs = (logs_data as MapLogRow[] | undefined) ?? [];
  const all_assignments = (assignments_data as MapTagAssignmentRow[] | undefined) ?? [];

  const checked_out_map_ids = new Set(
    all_logs.filter((log) => log.checked_out_at && !log.checked_in_at).map((log) => log.map_id),
  );

  const last_activity_by_map_id = new Map<string, string>();
  for (const log of all_logs) {
    const activity = log.checked_in_at ?? log.checked_out_at ?? "";
    const current = last_activity_by_map_id.get(log.map_id) ?? "";
    if (activity > current) {
      last_activity_by_map_id.set(log.map_id, activity);
    }
  }

  const tag_map_ids = new Set(
    all_assignments.filter((a) => filter.tag_ids.includes(a.tag_id)).map((a) => a.map_id),
  );

  const all_tagged_map_ids = new Set(all_assignments.map((a) => a.map_id));

  const filtered = maps.filter((map) => {
    if (filter.checked_out_only && !checked_out_map_ids.has(map.id!)) {
      return false;
    }
    if (filter.untagged_only && all_tagged_map_ids.has(map.id!)) {
      return false;
    }
    if (!filter.untagged_only && filter.tag_ids.length > 0 && !tag_map_ids.has(map.id!)) {
      return false;
    }
    const q = normalizeMapSearchText(search_query);
    if (q) {
      if (
        !normalizeMapSearchText(map.name).includes(q) &&
        !normalizeMapSearchText(map.details ?? "").includes(q)
      ) {
        return false;
      }
    }
    return true;
  });

  if (sort_order === "recent_activity") {
    filtered.sort((a, b) => {
      const a_date = last_activity_by_map_id.get(a.id ?? "") ?? "";
      const b_date = last_activity_by_map_id.get(b.id ?? "") ?? "";
      return b_date.localeCompare(a_date) || a.name.localeCompare(b.name);
    });
  } else {
    filtered.sort((a, b) => a.name.localeCompare(b.name));
  }

  if (filtered.length === 0) {
    return (
      <div style={{ padding: "16px", textAlign: "center", color: "var(--ion-color-medium)" }}>
        No maps found
      </div>
    );
  }

  return (
    <IonList>
      {filtered.map((map) => (
        <MapListItem
          key={map.id}
          map={map}
          onMapSelect={onMapSelect}
          onPreviewImage={onPreviewImage}
        />
      ))}
    </IonList>
  );
}
