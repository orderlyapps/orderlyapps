import { z } from "zod";

import type { MapStreetLabel } from "../export/schema.ts";

export const MAP_STREET_LABEL_TABLE = "map_street_label";

// Mirrors the Supabase "map_street_label" table: one row per user-drawn street
// name line, shared by the congregation. `id` is the client-generated label id
// so per-device visibility settings can keep referencing it; `position`
// preserves the label list order.
export const mapStreetLabelRowSchema = z.object({
  id: z.string().min(1),
  map_id: z.string().min(1),
  congregation_id: z.string().min(1),
  position: z.number().int(),
  text: z.string(),
  path: z.array(z.tuple([z.number(), z.number()])),
});

export type MapStreetLabelRow = z.infer<typeof mapStreetLabelRowSchema>;

function pathsEqual(a: readonly (readonly number[])[], b: readonly (readonly number[])[]): boolean {
  return (
    a.length === b.length &&
    a.every((point, index) => point[0] === b[index][0] && point[1] === b[index][1])
  );
}

// Converts stored rows into label objects sorted by their saved position, then
// id for a deterministic order when positions tie.
export function streetLabelRowsToLabels(rows: MapStreetLabelRow[]): MapStreetLabel[] {
  return [...rows]
    .sort((a, b) => a.position - b.position || a.id.localeCompare(b.id))
    .map((row) => ({ id: row.id, text: row.text, path: row.path }));
}

export interface StreetLabelSyncPlan {
  inserts: MapStreetLabelRow[];
  updates: MapStreetLabelRow[];
  deletes: string[];
}

// Diffs the desired label list against the stored rows so callers can apply
// the minimal set of collection mutations. `position` is the label's index in
// the desired list; hidden visibility is a per-device setting and never
// reaches this table.
export function streetLabelSyncPlan(
  rows: MapStreetLabelRow[],
  labels: MapStreetLabel[],
  mapId: string,
  congregationId: string,
): StreetLabelSyncPlan {
  const remaining = new Map(rows.map((row) => [row.id, row]));
  const inserts: MapStreetLabelRow[] = [];
  const updates: MapStreetLabelRow[] = [];
  const deletes: string[] = [];

  labels.forEach((label, index) => {
    const row = remaining.get(label.id);
    if (!row) {
      inserts.push({
        id: label.id,
        map_id: mapId,
        congregation_id: congregationId,
        position: index,
        text: label.text,
        path: label.path,
      });
      return;
    }
    remaining.delete(label.id);
    if (row.position !== index || row.text !== label.text || !pathsEqual(row.path, label.path)) {
      updates.push({
        ...row,
        position: index,
        text: label.text,
        path: label.path,
      });
    }
  });

  deletes.push(...remaining.keys());
  return { inserts, updates, deletes };
}
