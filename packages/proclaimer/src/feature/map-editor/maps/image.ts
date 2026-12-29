import { getSupabase } from "../../../database/supabase/context.ts";
import type { MapCollection } from "./collection.ts";
import type { MapRow } from "./schema.ts";

export const MAP_IMAGE_PREFIX = "storage://map/";
export const MAP_IMAGE_MAX_BYTES = 20 * 1024 * 1024;
export const MAP_IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif", "image/avif"];

export function normalizeMapImageUrl(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const url = new URL(trimmed);
  if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) {
    throw new Error("Enter an HTTP or HTTPS image URL.");
  }
  return url.href;
}

async function removeMapImage(path: string): Promise<void> {
  const { error } = await getSupabase().storage.from("map").remove([path]);
  if (error) throw error;
}

export async function saveMapImageUrl(
  row: MapRow,
  collection: MapCollection,
  url: string | null,
): Promise<void> {
  if (!row.id) throw new Error("Save the map before changing its image.");
  let previousUrl = row.url;
  const tx = collection.update(row.id, (draft) => {
    previousUrl = draft.url;
    draft.url = url;
  });
  await tx.isPersisted.promise;
  const prefix = `${MAP_IMAGE_PREFIX}${row.congregation_id}/${row.id}/`;
  if (previousUrl !== url && previousUrl?.startsWith(prefix)) {
    await removeMapImage(previousUrl.slice(MAP_IMAGE_PREFIX.length)).catch((error: unknown) => {
      console.warn("Map image saved, but previous image cleanup failed", error);
    });
  }
}

export async function uploadMapImage(
  blob: Blob,
  row: MapRow,
  collection: MapCollection,
): Promise<void> {
  if (!row.id) throw new Error("Save the map before uploading an image.");
  if (!MAP_IMAGE_TYPES.includes(blob.type))
    throw new Error("Choose a PNG, JPEG, WebP, GIF, or AVIF image.");
  if (!blob.size || blob.size > MAP_IMAGE_MAX_BYTES)
    throw new Error("Choose an image smaller than 20 MB.");
  const extension = blob.type.split("/")[1];
  const path = `${row.congregation_id}/${row.id}/${crypto.randomUUID()}.${extension}`;
  const { error } = await getSupabase()
    .storage.from("map")
    .upload(path, blob, { contentType: blob.type });
  if (error) throw error;
  try {
    await saveMapImageUrl(row, collection, `${MAP_IMAGE_PREFIX}${path}`);
  } catch (failure) {
    await removeMapImage(path).catch((error: unknown) => {
      console.warn("Failed to clean up unpersisted map image", error);
    });
    throw failure;
  }
}
