import { IonList } from "@ionic/react";
import { useMapsList } from "../hooks/useMapsList";
import { MapListItem } from "./map-list-item/MapListItem";
import type { MapRow } from "@amodeo/proclaimer/feature/territory";
import { normalizeMapSearchText } from "../utils/mapSearch";

interface MapListProps {
  onMapSelect: (map: MapRow) => void;
  onPreviewImage: (url: string) => void;
  search_query: string;
  include_all_maps?: boolean;
}

export function MapList({
  onMapSelect,
  onPreviewImage,
  search_query,
  include_all_maps = false,
}: MapListProps) {
  const maps = useMapsList(include_all_maps);

  const filtered = maps
    .filter((map) => {
      const q = normalizeMapSearchText(search_query);
      if (q) {
        return (
          normalizeMapSearchText(map.name).includes(q) ||
          normalizeMapSearchText(map.details ?? "").includes(q)
        );
      }
      return true;
    })
    .sort((a, b) => a.name.localeCompare(b.name));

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
