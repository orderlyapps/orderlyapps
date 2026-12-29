import { useMemo } from "react";

import { useLiveQuery, eq } from "@tanstack/react-db";

import { useSettings } from "../settings.ts";
import { mapTagAssignmentCollection, mapTagCollection } from "../../territory/index.ts";
import type { MapTagAssignmentRow, MapTagRow } from "./schema.ts";

function toError(value: unknown): Error {
  if (value instanceof Error) {
    return value;
  }
  const message = (value as { message?: unknown } | null)?.message;
  return new Error(typeof message === "string" ? message : "Failed to load map tags");
}

function collectionError(collection: { utils: { isError: boolean; lastError: unknown } } | null) {
  return collection?.utils.isError && collection.utils.lastError != null
    ? toError(collection.utils.lastError)
    : null;
}

export interface UseMapTagsResult {
  tags: MapTagRow[];
  isLoading: boolean;
  error: Error | null;
  collection: typeof mapTagCollection | null;
}

export function useMapTags(congregationId?: string): UseMapTagsResult {
  const { settings } = useSettings();
  const resolvedId = (congregationId ?? settings.congregationId).trim();

  const { data, isLoading } = useLiveQuery(
    (q) => {
      if (!resolvedId) return undefined;
      return q.from({ t: mapTagCollection }).where(({ t }) => eq(t.congregation_id, resolvedId));
    },
    [resolvedId],
  );

  const tags = useMemo(() => (data ?? []) as unknown as MapTagRow[], [data]);

  return {
    tags,
    isLoading: resolvedId !== "" && isLoading,
    error: collectionError(resolvedId ? mapTagCollection : null),
    collection: resolvedId ? mapTagCollection : null,
  };
}

export interface UseMapTagAssignmentsResult {
  assignments: MapTagAssignmentRow[];
  isLoading: boolean;
  error: Error | null;
  collection: typeof mapTagAssignmentCollection | null;
}

export function useMapTagAssignments(mapId?: string | null): UseMapTagAssignmentsResult {
  const resolvedId = (mapId ?? "").trim();

  const { data, isLoading } = useLiveQuery(
    (q) => {
      if (!resolvedId) return undefined;
      return q.from({ a: mapTagAssignmentCollection }).where(({ a }) => eq(a.map_id, resolvedId));
    },
    [resolvedId],
  );

  const assignments = useMemo(() => (data ?? []) as unknown as MapTagAssignmentRow[], [data]);

  return {
    assignments,
    isLoading: resolvedId !== "" && isLoading,
    error: collectionError(resolvedId ? mapTagAssignmentCollection : null),
    collection: resolvedId ? mapTagAssignmentCollection : null,
  };
}
