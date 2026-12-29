import { useMemo } from "react";

import { useLiveQuery, eq } from "@tanstack/react-db";

import { useSettings } from "../settings.ts";
import { mapMasterCollection } from "../../territory/index.ts";
import type { MapBounds } from "../maps/schema.ts";
import {
  mapMasterToBounds,
  mapMasterToGeoJSON,
  type MapMasterGeoJSON,
  type MapMasterRow,
} from "./schema.ts";

export interface UseMasterMapResult {
  master: MapMasterRow | null;
  geojson: MapMasterGeoJSON;
  bounds: MapBounds | null;
  isLoading: boolean;
  error: Error | null;
  collection: typeof mapMasterCollection | null;
}

function toError(value: unknown): Error {
  if (value instanceof Error) {
    return value;
  }
  const message = (value as { message?: unknown } | null)?.message;
  return new Error(typeof message === "string" ? message : "Failed to load master map");
}

export function useMasterMap(congregationId?: string): UseMasterMapResult {
  const { settings } = useSettings();
  const resolvedId = (congregationId ?? settings.congregationId).trim();

  const { data, isLoading } = useLiveQuery(
    (q) => {
      if (!resolvedId) return undefined;
      return q
        .from({ mm: mapMasterCollection })
        .where(({ mm }) => eq(mm.congregation_id, resolvedId));
    },
    [resolvedId],
  );

  const master = useMemo(() => (data?.[0] ?? null) as unknown as MapMasterRow | null, [data]);
  const geojson = useMemo(() => mapMasterToGeoJSON(master), [master]);
  const bounds = useMemo(() => mapMasterToBounds(master), [master]);

  const queryError =
    mapMasterCollection.utils.isError && mapMasterCollection.utils.lastError != null
      ? toError(mapMasterCollection.utils.lastError)
      : null;

  return {
    master,
    geojson,
    bounds,
    isLoading: resolvedId !== "" && isLoading,
    error: queryError,
    collection: resolvedId ? mapMasterCollection : null,
  };
}
