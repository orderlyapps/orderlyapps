import { useMemo } from "react";

import { useLiveQuery, eq } from "@tanstack/react-db";

import { mapStreetLabelCollection } from "../../territory/index.ts";
import type { MapStreetLabelRow } from "./schema.ts";

function toError(value: unknown): Error {
  if (value instanceof Error) {
    return value;
  }
  const message = (value as { message?: unknown } | null)?.message;
  return new Error(typeof message === "string" ? message : "Failed to load street labels");
}

export interface UseMapStreetLabelRowsResult {
  rows: MapStreetLabelRow[];
  isLoading: boolean;
  error: Error | null;
  collection: typeof mapStreetLabelCollection | null;
}

export function useMapStreetLabelRows(mapId?: string | null): UseMapStreetLabelRowsResult {
  const resolvedId = (mapId ?? "").trim();

  const { data, isLoading } = useLiveQuery(
    (q) => {
      if (!resolvedId) return undefined;
      return q.from({ l: mapStreetLabelCollection }).where(({ l }) => eq(l.map_id, resolvedId));
    },
    [resolvedId],
  );

  const rows = useMemo(
    () =>
      [...((data ?? []) as unknown as MapStreetLabelRow[])].sort(
        (a, b) => a.position - b.position || a.id.localeCompare(b.id),
      ),
    [data],
  );

  const queryError =
    mapStreetLabelCollection.utils.isError && mapStreetLabelCollection.utils.lastError != null
      ? toError(mapStreetLabelCollection.utils.lastError)
      : null;

  return {
    rows,
    isLoading: resolvedId !== "" && isLoading,
    error: queryError,
    collection: resolvedId ? mapStreetLabelCollection : null,
  };
}
