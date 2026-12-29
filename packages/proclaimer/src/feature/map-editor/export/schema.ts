import { z } from "zod";

import type { MapboxLngLatTuple } from "../schema.ts";
import {
  boundaryToPolygonCoords,
  type MapBoundary,
  type MapPolygonFeature,
} from "../maps/schema.ts";

// Colors for the export preview/image. Mapbox styles cannot resolve CSS
// variables, so values are duplicated from the app theme and the light
// basemap's road-label layer here.
export const MAP_EXPORT_BOUNDARY_COLOR = "#ef4444";
export const MAP_EXPORT_BLOCK_COLOR = "#4a6da7";
export const MAP_EXPORT_STREET_LABEL_COLOR = "#000000";
export const MAP_EXPORT_DRAFT_COLOR = "#4a6da7";

// Multiplier applied to the export overlay's boundary stroke width and
// block/face label size. Persisted per map inside the export view.
export const MAP_EXPORT_WEIGHT_MIN = 1;
export const MAP_EXPORT_WEIGHT_MAX = 3;
export const MAP_EXPORT_WEIGHT_DEFAULT = 1;

// Opacity of the export overlay's block/face lines. Persisted per map.
export const MAP_EXPORT_LINE_OPACITY_MIN = 0.1;
export const MAP_EXPORT_LINE_OPACITY_MAX = 1;
export const MAP_EXPORT_LINE_OPACITY_DEFAULT = 0.6;

// Multiplier applied to basemap road labels and the user-drawn street name
// labels so both stay the same size. Persisted per map.
export const MAP_EXPORT_ROAD_LABEL_SIZE_MIN = 0.5;
export const MAP_EXPORT_ROAD_LABEL_SIZE_MAX = 3;
export const MAP_EXPORT_ROAD_LABEL_SIZE_DEFAULT = 1;

export function scaleMapRoadWidth(value: unknown, multiplier: number): unknown {
  if (typeof value === "number") {
    return value * multiplier;
  }
  if (Array.isArray(value)) {
    if (
      value[0] === "interpolate" ||
      value[0] === "interpolate-hcl" ||
      value[0] === "interpolate-lab"
    ) {
      return value.map((part, index) =>
        index >= 4 && index % 2 === 0 ? scaleMapRoadWidth(part, multiplier) : part,
      );
    }
    if (value[0] === "step") {
      return value.map((part, index) =>
        index >= 2 && index % 2 === 0 ? scaleMapRoadWidth(part, multiplier) : part,
      );
    }
    return ["*", value, multiplier];
  }
  if (value && typeof value === "object" && "stops" in value && Array.isArray(value.stops)) {
    return {
      ...value,
      stops: value.stops.map(([stop, width]: [unknown, unknown]) => [
        stop,
        scaleMapRoadWidth(width, multiplier),
      ]),
    };
  }
  return value;
}

// A user-drawn street name: `path` is the [lng, lat] polyline the text
// follows, `text` is rendered along it by a symbol layer.
export const mapStreetLabelSchema = z.object({
  id: z.string().min(1),
  text: z.string(),
  path: z.array(z.tuple([z.number(), z.number()])),
  // Hidden labels keep their path but are not rendered on the map or in the
  // exported image. Absent means visible so older records stay visible.
  hidden: z.boolean().optional(),
});

export type MapStreetLabel = z.infer<typeof mapStreetLabelSchema>;

// Per-device street-label record kept inside the settings document. Only the
// visibility flag (`hidden`) is written going forward; `text`/`path` appear
// solely on legacy records that predate Supabase storage and are migrated to
// the map_street_label table on next load.
export const mapStreetLabelSettingSchema = z.object({
  id: z.string().min(1),
  text: z.string().optional(),
  path: z.array(z.tuple([z.number(), z.number()])).optional(),
  hidden: z.boolean().optional(),
});

export type MapStreetLabelSetting = z.infer<typeof mapStreetLabelSettingSchema>;

// Street-label visibility persisted per map on the user's device: congregation
// id -> map key (mapRowKey) -> per-label records. The label geometry itself
// (name + line path) is shared data stored in Supabase.
export type MapStreetLabelsByMap = Record<string, MapStreetLabelSetting[]>;
export type MapStreetLabelsByCongregation = Record<string, MapStreetLabelsByMap>;

export function getMapStreetLabels(
  all: MapStreetLabelsByCongregation | null | undefined,
  congregationId: string,
  mapKey: string,
): MapStreetLabelSetting[] {
  return all?.[congregationId]?.[mapKey] ?? [];
}

// Returns a copy of `all` with `labels` stored for the map, pruning empty
// map/congregation entries.
export function withMapStreetLabels(
  all: MapStreetLabelsByCongregation | null | undefined,
  congregationId: string,
  mapKey: string,
  labels: MapStreetLabelSetting[],
): MapStreetLabelsByCongregation {
  const byCongregation: MapStreetLabelsByCongregation = {};
  for (const [congId, byMap] of Object.entries(all ?? {})) {
    const nextByMap: MapStreetLabelsByMap = {};
    for (const [key, value] of Object.entries(byMap)) {
      if (congId === congregationId && key === mapKey) {
        continue;
      }
      nextByMap[key] = value;
    }
    if (Object.keys(nextByMap).length > 0) {
      byCongregation[congId] = nextByMap;
    }
  }
  if (labels.length > 0) {
    byCongregation[congregationId] = {
      ...byCongregation[congregationId],
      [mapKey]: labels,
    };
  }
  return byCongregation;
}

export function updateMapStreetLabel(
  labels: MapStreetLabel[],
  id: string,
  update: (label: MapStreetLabel) => MapStreetLabel,
): MapStreetLabel[] {
  return labels.map((label) => (label.id === id ? update(label) : label));
}

export function moveMapStreetLabelVertex(
  labels: MapStreetLabel[],
  id: string,
  index: number,
  coordinate: MapboxLngLatTuple,
): MapStreetLabel[] {
  return updateMapStreetLabel(labels, id, (label) => ({
    ...label,
    path: label.path.map((point, pointIndex) =>
      pointIndex === index ? [coordinate[0], coordinate[1]] : point,
    ),
  }));
}

// Inserts a vertex at `index` (the position the new point occupies after
// insertion), matching how midpoint clicks add a point on a segment.
export function insertMapStreetLabelVertex(
  labels: MapStreetLabel[],
  id: string,
  index: number,
  coordinate: MapboxLngLatTuple,
): MapStreetLabel[] {
  return updateMapStreetLabel(labels, id, (label) => ({
    ...label,
    path: [
      ...label.path.slice(0, index),
      [coordinate[0], coordinate[1]],
      ...label.path.slice(index),
    ],
  }));
}

// Removes a vertex while keeping at least two points so the street label can
// still be rendered as a LineString.
export function removeMapStreetLabelVertex(
  labels: MapStreetLabel[],
  id: string,
  index: number,
): MapStreetLabel[] {
  return updateMapStreetLabel(labels, id, (label) =>
    label.path.length <= 2
      ? label
      : {
          ...label,
          path: label.path.filter((_, pointIndex) => pointIndex !== index),
        },
  );
}

// Export preview settings for a map: `center` is the saved [lng, lat] camera
// position, with zoom, pitch, and bearing saved alongside it. The camera
// fields are written together by the Save View action, while the style
// settings (`boundaryThickness`, `labelSize`, `lineOpacity`, `roadWidth`,
// `roadLabelSize`, `boxContentSize`) can each persist on their own. `weight` is a legacy field
// that used to scale the boundary stroke and block/face labels together; it
// still parses and serves as the fallback for the two newer fields. Stored
// per map inside the settings document so it exports/imports with the street
// labels.
export const mapExportViewSchema = z
  .object({
    center: z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]).optional(),
    zoom: z.number().optional(),
    pitch: z.number().optional(),
    bearing: z.number().optional(),
    boxContentSize: z
      .number()
      .transform((value) => Math.min(2, Math.max(0.5, value)))
      .optional(),
    roadWidth: z
      .number()
      .transform((value) => Math.min(4, Math.max(1, value)))
      .optional(),
    // Clamped rather than rejected so weights saved under an older range still
    // parse instead of invalidating the whole views record.
    weight: z
      .number()
      .transform((value) => Math.min(MAP_EXPORT_WEIGHT_MAX, Math.max(MAP_EXPORT_WEIGHT_MIN, value)))
      .optional(),
    boundaryThickness: z
      .number()
      .transform((value) => Math.min(MAP_EXPORT_WEIGHT_MAX, Math.max(MAP_EXPORT_WEIGHT_MIN, value)))
      .optional(),
    labelSize: z
      .number()
      .transform((value) => Math.min(MAP_EXPORT_WEIGHT_MAX, Math.max(MAP_EXPORT_WEIGHT_MIN, value)))
      .optional(),
    lineOpacity: z
      .number()
      .transform((value) =>
        Math.min(MAP_EXPORT_LINE_OPACITY_MAX, Math.max(MAP_EXPORT_LINE_OPACITY_MIN, value)),
      )
      .optional(),
    roadLabelSize: z
      .number()
      .transform((value) =>
        Math.min(MAP_EXPORT_ROAD_LABEL_SIZE_MAX, Math.max(MAP_EXPORT_ROAD_LABEL_SIZE_MIN, value)),
      )
      .optional(),
  })
  .refine((view) => {
    const cameraFields = [view.center, view.zoom, view.pitch, view.bearing];
    const hasCameraField = cameraFields.some((field) => field !== undefined);
    const hasCompleteCamera = cameraFields.every((field) => field !== undefined);
    return (
      (!hasCameraField || hasCompleteCamera) &&
      (hasCompleteCamera ||
        view.weight !== undefined ||
        view.boundaryThickness !== undefined ||
        view.labelSize !== undefined ||
        view.lineOpacity !== undefined ||
        view.roadLabelSize !== undefined ||
        view.roadWidth !== undefined ||
        view.boxContentSize !== undefined)
    );
  });

export type MapExportView = z.infer<typeof mapExportViewSchema>;

export interface MapExportCamera {
  center: MapboxLngLatTuple;
  zoom: number;
  pitch: number;
  bearing: number;
}

export function isMapExportView(value: unknown): value is MapExportView {
  return mapExportViewSchema.safeParse(value).success;
}

export function getMapExportCamera(view: MapExportView | null | undefined): MapExportCamera | null {
  if (
    !view ||
    view.center === undefined ||
    view.zoom === undefined ||
    view.pitch === undefined ||
    view.bearing === undefined
  ) {
    return null;
  }
  return {
    center: [view.center[0], view.center[1]],
    zoom: view.zoom,
    pitch: view.pitch,
    bearing: view.bearing,
  };
}

export function areMapExportViewValuesEqual(a: MapExportView, b: MapExportView): boolean {
  const centersEqual =
    a.center === undefined || b.center === undefined
      ? a.center === b.center
      : a.center[0] === b.center[0] && a.center[1] === b.center[1];
  // `weight` is legacy: the newer boundary/label fields take precedence and
  // fall back to it, so equality compares the effective rendered values.
  const boundaryThickness = (view: MapExportView) =>
    view.boundaryThickness ?? view.weight ?? MAP_EXPORT_WEIGHT_DEFAULT;
  const labelSize = (view: MapExportView) =>
    view.labelSize ?? view.weight ?? MAP_EXPORT_WEIGHT_DEFAULT;
  return (
    centersEqual &&
    a.zoom === b.zoom &&
    a.pitch === b.pitch &&
    a.bearing === b.bearing &&
    boundaryThickness(a) === boundaryThickness(b) &&
    labelSize(a) === labelSize(b) &&
    (a.lineOpacity ?? MAP_EXPORT_LINE_OPACITY_DEFAULT) ===
      (b.lineOpacity ?? MAP_EXPORT_LINE_OPACITY_DEFAULT) &&
    (a.roadLabelSize ?? MAP_EXPORT_ROAD_LABEL_SIZE_DEFAULT) ===
      (b.roadLabelSize ?? MAP_EXPORT_ROAD_LABEL_SIZE_DEFAULT) &&
    (a.roadWidth ?? 1) === (b.roadWidth ?? 1) &&
    (a.boxContentSize ?? 1) === (b.boxContentSize ?? 1)
  );
}

export type MapExportViewsByMap = Record<string, MapExportView>;
export type MapExportViewsByCongregation = Record<string, MapExportViewsByMap>;

export function getMapExportView(
  all: MapExportViewsByCongregation | null | undefined,
  congregationId: string,
  mapKey: string,
): MapExportView | null {
  return all?.[congregationId]?.[mapKey] ?? null;
}

// Returns a copy of `all` with `view` stored for the map, pruning empty
// map/congregation entries.
export function withMapExportView(
  all: MapExportViewsByCongregation | null | undefined,
  congregationId: string,
  mapKey: string,
  view: MapExportView,
): MapExportViewsByCongregation {
  const byCongregation: MapExportViewsByCongregation = {};
  for (const [congId, byMap] of Object.entries(all ?? {})) {
    const nextByMap: MapExportViewsByMap = {};
    for (const [key, value] of Object.entries(byMap)) {
      if (congId === congregationId && key === mapKey) {
        continue;
      }
      nextByMap[key] = value;
    }
    if (Object.keys(nextByMap).length > 0) {
      byCongregation[congId] = nextByMap;
    }
  }
  byCongregation[congregationId] = {
    ...byCongregation[congregationId],
    [mapKey]: view,
  };
  return byCongregation;
}

export type MapExportLineFeature = {
  type: "Feature";
  geometry: { type: "LineString"; coordinates: number[][] };
  properties: { id: string; name: string };
};

export type MapExportPointFeature = {
  type: "Feature";
  geometry: { type: "Point"; coordinates: number[] };
  properties: { id: string };
};

export type MapExportGeoJSON = {
  type: "FeatureCollection";
  features: (MapExportLineFeature | MapExportPointFeature)[];
};

// Converts street labels into LineString features. Only labels with at least
// two path points can carry text, so shorter drafts are dropped. Hidden labels
// are dropped too so they disappear from both the preview and the export.
export function streetLabelsToGeoJSON(labels: MapStreetLabel[]): MapExportGeoJSON {
  const features: MapExportGeoJSON["features"] = [];
  for (const label of labels) {
    if (label.hidden || label.path.length < 2) {
      continue;
    }
    features.push({
      type: "Feature",
      geometry: { type: "LineString", coordinates: label.path.map(([lng, lat]) => [lng, lat]) },
      properties: { id: label.id, name: label.text },
    });
  }
  return { type: "FeatureCollection", features };
}

// In-progress street name path: the LineString plus a Point per vertex so the
// user can see each tap while drawing.
export function draftPathToGeoJSON(path: MapboxLngLatTuple[]): MapExportGeoJSON {
  const features: MapExportGeoJSON["features"] = [];
  if (path.length >= 2) {
    features.push({
      type: "Feature",
      geometry: { type: "LineString", coordinates: path.map(([lng, lat]) => [lng, lat]) },
      properties: { id: "draft", name: "" },
    });
  }
  path.forEach(([lng, lat], index) => {
    features.push({
      type: "Feature",
      geometry: { type: "Point", coordinates: [lng, lat] },
      properties: { id: `draft-vertex-${index}` },
    });
  });
  return { type: "FeatureCollection", features };
}

// Boundary polygon feature for the export layer (no label point — the white
// info box carries the map name).
export function mapExportBoundaryFeature(
  boundary: MapBoundary | null | undefined,
): MapPolygonFeature | null {
  const coordinates = boundaryToPolygonCoords(boundary);
  if (!coordinates) {
    return null;
  }
  return {
    type: "Feature",
    geometry: { type: "Polygon", coordinates },
    properties: { id: null, name: "", details: null },
  };
}
