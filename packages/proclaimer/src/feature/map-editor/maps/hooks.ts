import { useMemo } from "react";

import { useLiveQuery, eq } from "@tanstack/react-db";

import { useSettings } from "../settings.ts";
import { mapCollection } from "../../territory/index.ts";
import {
  mapRowsToBounds,
  mapRowsToGeoJSON,
  type MapBounds,
  type MapPolygonsGeoJSON,
  type MapRow,
} from "./schema.ts";

export interface UseMapPolygonsResult {
  congregationId: string;
  maps: MapRow[];
  geojson: MapPolygonsGeoJSON;
  bounds: MapBounds | null;
  isLoading: boolean;
  error: Error | null;
  collection: typeof mapCollection | null;
}

function toError(value: unknown): Error {
  if (value instanceof Error) {
    return value;
  }
  const message = (value as { message?: unknown } | null)?.message;
  return new Error(typeof message === "string" ? message : "Failed to load maps");
}

export function useMapPolygons(congregationId?: string): UseMapPolygonsResult {
  const { settings } = useSettings();
  const resolvedId = (congregationId ?? settings.congregationId).trim();

  const { data, isLoading } = useLiveQuery(
    (q) => {
      if (!resolvedId) return undefined;
      return q.from({ m: mapCollection }).where(({ m }) => eq(m.congregation_id, resolvedId));
    },
    [resolvedId],
  );

  const maps = useMemo(() => (data ?? []) as unknown as MapRow[], [data]);
  const geojson = useMemo(() => mapRowsToGeoJSON(maps), [maps]);
  const bounds = useMemo(() => mapRowsToBounds(maps), [maps]);

  const queryError =
    mapCollection.utils.isError && mapCollection.utils.lastError != null
      ? toError(mapCollection.utils.lastError)
      : null;

  return {
    congregationId: resolvedId,
    maps,
    geojson,
    bounds,
    isLoading: resolvedId !== "" && isLoading,
    error: queryError,
    collection: resolvedId ? mapCollection : null,
  };
}
