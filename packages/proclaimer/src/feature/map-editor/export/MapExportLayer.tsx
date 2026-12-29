import { useEffect, useMemo } from "react";

import { Layer, Source, useMap } from "react-map-gl/mapbox";
import type { LineLayerSpecification, SymbolLayerSpecification } from "mapbox-gl";

import { MAP_EDIT_MULTICOLOR_PALETTE } from "../edit/schema.ts";
import { mapBlocksToGeoJSON, type MapRow } from "../maps/schema.ts";
import {
  draftPathToGeoJSON,
  mapExportBoundaryFeature,
  streetLabelsToGeoJSON,
  scaleMapRoadWidth,
  MAP_EXPORT_BLOCK_COLOR,
  MAP_EXPORT_BOUNDARY_COLOR,
  MAP_EXPORT_DRAFT_COLOR,
  MAP_EXPORT_LINE_OPACITY_DEFAULT,
  MAP_EXPORT_ROAD_LABEL_SIZE_DEFAULT,
  MAP_EXPORT_STREET_LABEL_COLOR,
  MAP_EXPORT_WEIGHT_DEFAULT,
  type MapStreetLabel,
} from "./schema.ts";
import type { MapboxLngLatTuple } from "../schema.ts";
import { useBeforeId } from "../use-before-id.ts";

export const MAP_EXPORT_BOUNDARY_SOURCE_ID = "map-export-boundary";
export const MAP_EXPORT_BLOCKS_SOURCE_ID = "map-export-blocks";
export const MAP_EXPORT_STREETS_SOURCE_ID = "map-export-streets";
export const MAP_EXPORT_DRAFT_SOURCE_ID = "map-export-draft";

export interface MapExportLayerProps {
  mapRow: MapRow | null;
  streetLabels?: MapStreetLabel[];
  /** In-progress street name path shown while the user is drawing it. */
  draftPath?: MapboxLngLatTuple[] | null;
  /** Street label whose path is being reshaped; its vertices get an overlay line. */
  editingStreetId?: string | null;
  showStreetLines?: boolean;
  /** Renders the map's blocks/faces and their labels. */
  showBlocks?: boolean;
  /** Renders walkways; independent of `showBlocks`. */
  showWalkways?: boolean;
  /** Scales the boundary stroke width. */
  boundaryThickness?: number;
  /** Scales the block/face label size. */
  labelSize?: number;
  /** Opacity of the block/face lines. */
  lineOpacity?: number;
  roadWidth?: number;
  /** Scales basemap road labels and street name labels together. */
  roadLabelSize?: number;
}

// Matches the `road-label` layer in the light basemap style.
const labelTextSize: [
  "interpolate",
  ["linear"],
  ["zoom"],
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
] = ["interpolate", ["linear"], ["zoom"], 10, 8, 15, 11.5, 17, 22.5, 18, 40];

const blockLabelTextSize = (
  labelSize: number,
): ["interpolate", ["linear"], ["zoom"], number, number, number, number] => [
  "interpolate",
  ["linear"],
  ["zoom"],
  10,
  18 * labelSize,
  16,
  26 * labelSize,
];

// Renders the selected map's boundary, blocks/faces, and user-drawn street
// names for the export preview. Everything is painted into the map canvas, so
// it is captured automatically by the image export.
export function MapExportLayer({
  mapRow,
  streetLabels = [],
  draftPath = null,
  editingStreetId = null,
  showStreetLines = false,
  showBlocks = true,
  showWalkways = true,
  boundaryThickness = MAP_EXPORT_WEIGHT_DEFAULT,
  labelSize = MAP_EXPORT_WEIGHT_DEFAULT,
  lineOpacity = MAP_EXPORT_LINE_OPACITY_DEFAULT,
  roadWidth = 1,
  roadLabelSize = MAP_EXPORT_ROAD_LABEL_SIZE_DEFAULT,
}: MapExportLayerProps) {
  const { current: map } = useMap();
  const roadLabelBeforeId = useBeforeId("road-label");

  useEffect(() => {
    if (!map) {
      return;
    }
    type RoadProperty = "line-width" | "line-gap-width" | "line-offset";
    type RoadWidth = NonNullable<LineLayerSpecification["paint"]>["line-width"];
    type RoadLabelSize = NonNullable<SymbolLayerSpecification["layout"]>["text-size"];
    const originalWidths: { id: string; property: RoadProperty; value: RoadWidth }[] = [];
    const originalLabelSizes: { id: string; value: RoadLabelSize }[] = [];
    const apply = () => {
      for (const layer of map.getStyle()?.layers ?? []) {
        if (layer["source-layer"] !== "road") {
          continue;
        }
        if (layer.type === "line") {
          for (const property of ["line-width", "line-gap-width", "line-offset"] as const) {
            const value = layer.paint?.[property];
            if (value === undefined) {
              continue;
            }
            originalWidths.push({ id: layer.id, property, value });
            map
              .getMap()
              .setPaintProperty(
                layer.id,
                property,
                scaleMapRoadWidth(value, roadWidth) as RoadWidth,
              );
          }
        } else if (layer.type === "symbol") {
          const layout = (layer as SymbolLayerSpecification).layout;
          const size = layout?.["text-size"];
          // Only line-placed road-name labels scale. Shield/icon layers keep
          // their size so the text does not overflow the unscaled icon.
          if (
            size === undefined ||
            layout?.["icon-image"] !== undefined ||
            layout?.["symbol-placement"] !== "line"
          ) {
            continue;
          }
          originalLabelSizes.push({ id: layer.id, value: size });
          map
            .getMap()
            .setLayoutProperty(
              layer.id,
              "text-size",
              scaleMapRoadWidth(size, roadLabelSize) as RoadLabelSize,
            );
        }
      }
    };
    if (map.getStyle()?.layers?.length) {
      apply();
    } else {
      map.once("load", apply);
    }
    return () => {
      map.off("load", apply);
      if (!map.getMap().style) {
        return;
      }
      for (const { id, property, value } of originalWidths) {
        if (map.getLayer(id)) {
          map.getMap().setPaintProperty(id, property, value);
        }
      }
      for (const { id, value } of originalLabelSizes) {
        if (map.getLayer(id)) {
          map.getMap().setLayoutProperty(id, "text-size", value);
        }
      }
    };
  }, [map, roadWidth, roadLabelSize]);

  const boundaryGeojson = useMemo(
    () => ({
      type: "FeatureCollection" as const,
      features: [mapExportBoundaryFeature(mapRow?.boundary)].filter(
        (feature): feature is NonNullable<typeof feature> => feature !== null,
      ),
    }),
    [mapRow],
  );

  const blocksGeojson = useMemo(() => mapBlocksToGeoJSON(mapRow?.blocks), [mapRow]);
  const streetsGeojson = useMemo(() => {
    const geojson = streetLabelsToGeoJSON(streetLabels);
    return {
      ...geojson,
      features: geojson.features.map((feature) => ({
        ...feature,
        properties: {
          ...feature.properties,
          color:
            MAP_EDIT_MULTICOLOR_PALETTE[
              streetLabels.findIndex((label) => label.id === feature.properties.id) %
                MAP_EDIT_MULTICOLOR_PALETTE.length
            ],
        },
      })),
    };
  }, [streetLabels]);
  const draftGeojson = useMemo(() => draftPathToGeoJSON(draftPath ?? []), [draftPath]);
  const scaledBlockLabelTextSize = useMemo(() => blockLabelTextSize(labelSize), [labelSize]);
  // Street name labels share the basemap road-label scale so both always
  // render at the same size.
  const scaledStreetLabelTextSize = useMemo(
    () => scaleMapRoadWidth(labelTextSize, roadLabelSize) as typeof labelTextSize,
    [roadLabelSize],
  );

  return (
    <>
      <Source id={MAP_EXPORT_BOUNDARY_SOURCE_ID} type="geojson" data={boundaryGeojson}>
        <Layer
          id="map-export-boundary-line"
          type="line"
          beforeId={roadLabelBeforeId}
          layout={{ "line-cap": "round", "line-join": "round" }}
          paint={{
            "line-color": MAP_EXPORT_BOUNDARY_COLOR,
            "line-width": 3 * boundaryThickness,
            "line-opacity": 0.9,
          }}
        />
      </Source>
      {(showBlocks || showWalkways) && blocksGeojson.features.length > 0 ? (
        <Source id={MAP_EXPORT_BLOCKS_SOURCE_ID} type="geojson" data={blocksGeojson}>
          {showBlocks ? (
            <Layer
              id="map-export-blocks-line"
              type="line"
              filter={["!=", ["get", "type"], "walkway"]}
              layout={{ "line-cap": "round", "line-join": "round" }}
              paint={{
                "line-color": ["coalesce", ["get", "color"], MAP_EXPORT_BLOCK_COLOR],
                "line-width": ["case", ["==", ["geometry-type"], "LineString"], 2, 1.5],
                "line-dasharray": [1, 2],
                "line-opacity": lineOpacity,
              }}
            />
          ) : null}
          {showWalkways ? (
            <Layer
              id="map-export-walkways-line"
              type="line"
              filter={["==", ["get", "type"], "walkway"]}
              layout={{ "line-cap": "round", "line-join": "round" }}
              paint={{
                "line-color": ["coalesce", ["get", "color"], MAP_EXPORT_BLOCK_COLOR],
                "line-width": 6,
                "line-dasharray": [0.5, 1.5],
                "line-opacity": lineOpacity,
              }}
            />
          ) : null}
          {showBlocks ? (
            <Layer
              id="map-export-blocks-labels"
              type="symbol"
              minzoom={10}
              filter={["==", ["geometry-type"], "Point"]}
              layout={{
                "text-field": ["get", "name"],
                "text-size": scaledBlockLabelTextSize,
                "text-font": ["Open Sans Regular", "Arial Unicode MS Regular"],
                "text-anchor": "center",
                "symbol-placement": "point",
                "text-allow-overlap": true,
                "text-ignore-placement": true,
              }}
              paint={{
                "text-color": ["coalesce", ["get", "color"], MAP_EXPORT_BLOCK_COLOR],
                "text-halo-color": "#ffffff",
                "text-halo-width": 1.5,
              }}
            />
          ) : null}
        </Source>
      ) : null}
      {streetsGeojson.features.length > 0 ? (
        <Source id={MAP_EXPORT_STREETS_SOURCE_ID} type="geojson" data={streetsGeojson}>
          <Layer
            id="map-export-street-edit-line"
            type="line"
            filter={[
              "all",
              ["==", ["geometry-type"], "LineString"],
              showStreetLines ? ["literal", true] : ["==", ["get", "id"], editingStreetId ?? ""],
            ]}
            layout={{ "line-cap": "round", "line-join": "round" }}
            paint={{
              "line-color": ["get", "color"],
              "line-width": ["case", ["==", ["get", "id"], editingStreetId ?? ""], 3, 2],
              "line-dasharray": [1, 2],
              "line-opacity": 0.8,
            }}
          />
          <Layer
            id="map-export-street-labels"
            type="symbol"
            filter={["==", ["geometry-type"], "LineString"]}
            layout={{
              "symbol-placement": "line-center",
              "text-field": ["get", "name"],
              "text-font": ["DIN Pro Regular", "Arial Unicode MS Regular"],
              "text-size": scaledStreetLabelTextSize,
              "text-transform": "uppercase",
              "text-letter-spacing": 0.01,
              "text-padding": 1,
              "text-rotation-alignment": "map",
              "text-pitch-alignment": "viewport",
              "text-allow-overlap": true,
              "text-ignore-placement": true,
              "text-max-angle": 90,
            }}
            paint={{
              "text-color": MAP_EXPORT_STREET_LABEL_COLOR,
              "text-halo-color": "hsl(20, 25%, 100%)",
              "text-halo-width": 5,
              "text-halo-blur": 1,
            }}
          />
        </Source>
      ) : null}
      {draftGeojson.features.length > 0 ? (
        <Source id={MAP_EXPORT_DRAFT_SOURCE_ID} type="geojson" data={draftGeojson}>
          <Layer
            id="map-export-draft-line"
            type="line"
            filter={["==", ["geometry-type"], "LineString"]}
            layout={{ "line-cap": "round", "line-join": "round" }}
            paint={{
              "line-color": MAP_EXPORT_DRAFT_COLOR,
              "line-width": 2,
              "line-dasharray": [1, 1.5],
            }}
          />
          <Layer
            id="map-export-draft-points"
            type="circle"
            filter={["==", ["geometry-type"], "Point"]}
            paint={{
              "circle-radius": 4,
              "circle-color": "#ffffff",
              "circle-stroke-color": MAP_EXPORT_DRAFT_COLOR,
              "circle-stroke-width": 2,
            }}
          />
        </Source>
      ) : null}
    </>
  );
}
