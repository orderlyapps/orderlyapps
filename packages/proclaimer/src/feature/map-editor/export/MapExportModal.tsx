import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from "react";

import {
  IonButton,
  IonButtons,
  IonContent,
  IonFab,
  IonFabButton,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonModal,
  IonNote,
  IonRange,
  IonSpinner,
  IonTitle,
  IonToggle,
  IonToolbar,
  useIonAlert,
} from "@ionic/react";
import {
  arrowUndoOutline,
  checkmarkOutline,
  closeOutline,
  downloadOutline,
  cloudUploadOutline,
  eyeOffOutline,
  eyeOutline,
  locateOutline,
  moveOutline,
  optionsOutline,
  pencilOutline,
  saveOutline,
  shareOutline,
  textOutline,
  trashOutline,
} from "ionicons/icons";
import type { Map as MapboxMap, MapMouseEvent } from "mapbox-gl";
import { Marker, type MapProps } from "react-map-gl/mapbox";

import { MonthHeader } from "../components/MonthHeader.tsx";
import { getSettingsStore } from "../settings.ts";
import { useSettings } from "../settings.ts";
import { MAP_EDIT_MULTICOLOR_PALETTE } from "../edit/schema.ts";
import { DoNotCallSource } from "../../map/components/do-not-call-source/DoNotCallSource.tsx";
import { useMapPolygons } from "../maps/hooks.ts";
import { uploadMapImage } from "../maps/image.ts";
import { boundaryToBounds, mapRowKey, type MapRow } from "../maps/schema.ts";
import {
  streetLabelRowsToLabels,
  streetLabelSyncPlan,
  useMapStreetLabelRows,
  type MapStreetLabelRow,
} from "../street-labels/index.ts";
import { MapView } from "../MapView.tsx";
import { MAPBOX_LIGHT_STYLE, type MapboxLngLatTuple } from "../schema.ts";
import {
  captureMapImage,
  downloadImageBlob,
  mapImageFilename,
  northArrowRotation,
  shareImageBlob,
} from "./capture.ts";
import { MapExportLayer } from "./MapExportLayer.tsx";
import {
  getMapExportCamera,
  getMapExportView,
  getMapStreetLabels,
  insertMapStreetLabelVertex,
  MAP_EXPORT_DRAFT_COLOR,
  MAP_EXPORT_LINE_OPACITY_DEFAULT,
  MAP_EXPORT_LINE_OPACITY_MAX,
  MAP_EXPORT_LINE_OPACITY_MIN,
  MAP_EXPORT_ROAD_LABEL_SIZE_DEFAULT,
  MAP_EXPORT_ROAD_LABEL_SIZE_MAX,
  MAP_EXPORT_ROAD_LABEL_SIZE_MIN,
  MAP_EXPORT_WEIGHT_DEFAULT,
  MAP_EXPORT_WEIGHT_MAX,
  MAP_EXPORT_WEIGHT_MIN,
  moveMapStreetLabelVertex,
  removeMapStreetLabelVertex,
  updateMapStreetLabel,
  withMapExportView,
  withMapStreetLabels,
  type MapExportView,
  type MapStreetLabel,
  type MapStreetLabelSetting,
} from "./schema.ts";

export interface MapExportModalProps {
  isOpen: boolean;
  onDidDismiss: () => void;
  accessToken?: string | null;
  congregationId?: string;
  /** Key (id or name) of the map to preview/export. */
  selectedMap?: string | null;
}

interface StreetDraft {
  text: string;
  path: MapboxLngLatTuple[];
}

const overlayPanelStyle = {
  position: "absolute",
  background: "rgba(255, 255, 255, 0.8)",
  borderRadius: 10,
  boxShadow: "0 2px 8px rgba(0, 0, 0, 0.25)",
  padding: "10px 14px",
} as const;

const northNeedleStyle: CSSProperties = {
  display: "block",
  margin: "2px auto 0",
  transformOrigin: "50% 50%",
};

// Border drawn around the 16:9 export frame. The export crop measures the
// frame's content box, so this width is subtracted from the border-box rect.
const FRAME_BORDER_WIDTH = 2;

// Street label row ids are uuids (crypto.randomUUID); legacy settings records
// with any other id cannot be inserted into Supabase and stay local.
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const toolbarStyle = {
  position: "absolute",
  left: "50%",
  transform: "translateX(-50%)",
  bottom: "calc(var(--ion-safe-area-bottom, 0px) + 12px)",
  display: "flex",
  alignItems: "center",
  gap: 4,
  padding: "4px 6px",
  borderRadius: 24,
  background: "rgba(0, 0, 0, 0.55)",
  zIndex: 2,
} as const;

const toolbarButtonStyle = {
  margin: 0,
  "--color": "#fff",
  "--padding-start": "10px",
  "--padding-end": "10px",
} as const;

const streetVertexMarkerStyle: CSSProperties = {
  pointerEvents: "none",
};

const streetEditPointHitStyle: CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  width: 28,
  height: 28,
  pointerEvents: "auto",
  cursor: "pointer",
  touchAction: "manipulation",
};

const streetMidpointHitStyle: CSSProperties = {
  ...streetEditPointHitStyle,
  cursor: "copy",
};

const streetVertexDotStyle = (armed: boolean, selected: boolean, color: string): CSSProperties => ({
  boxSizing: "border-box",
  width: selected ? 22 : 16,
  height: selected ? 22 : 16,
  border: `1.5px solid ${armed ? "#ffffff" : color}`,
  borderRadius: "50%",
  background: armed ? color : selected ? "#d8e3f4" : "#ffffff",
  opacity: 0.9,
});

const streetMidpointDotStyle: CSSProperties = {
  width: 8,
  height: 8,
  border: `2px solid ${MAP_EXPORT_DRAFT_COLOR}`,
  borderRadius: "50%",
  background: "#ffffff",
  boxShadow: "0 1px 4px rgba(0, 0, 0, 0.25)",
};

const streetHandleRootStyle: CSSProperties = {
  position: "relative",
  width: 40,
  height: 90,
  pointerEvents: "none",
};

const streetHandleStemStyle: CSSProperties = {
  position: "absolute",
  left: "50%",
  top: 34,
  width: 2,
  height: 22,
  transform: "translateX(-50%)",
  borderRadius: 1,
  background: MAP_EXPORT_DRAFT_COLOR,
};

const streetHandleGripStyle: CSSProperties = {
  position: "absolute",
  left: "50%",
  top: 50,
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
  gap: 5,
  boxSizing: "border-box",
  width: 40,
  height: 40,
  transform: "translateX(-50%)",
  border: `3px solid ${MAP_EXPORT_DRAFT_COLOR}`,
  borderRadius: "50%",
  background: "#ffffff",
  boxShadow: "0 2px 8px rgba(0, 0, 0, 0.35)",
  cursor: "grab",
  pointerEvents: "auto",
  touchAction: "none",
};

const streetHandleGripLineStyle: CSSProperties = {
  width: 14,
  height: 2,
  borderRadius: 1,
  background: MAP_EXPORT_DRAFT_COLOR,
};

const streetDeleteButtonStyle: CSSProperties = {
  height: 32,
  padding: "0 12px",
  border: 0,
  borderRadius: 999,
  background: MAP_EXPORT_DRAFT_COLOR,
  boxShadow: "0 2px 8px rgba(0, 0, 0, 0.35)",
  color: "#ffffff",
  cursor: "pointer",
  fontFamily: "inherit",
  fontSize: 13,
  fontWeight: 600,
  pointerEvents: "auto",
  touchAction: "manipulation",
};

const stopNativePropagationBeforeMapbox = (event: { nativeEvent: Event }) => {
  event.nativeEvent.stopPropagation();
};

const streetVertexControlCaptureProps = {
  onClickCapture: stopNativePropagationBeforeMapbox,
  onContextMenuCapture: stopNativePropagationBeforeMapbox,
  onDoubleClickCapture: stopNativePropagationBeforeMapbox,
  onMouseDownCapture: stopNativePropagationBeforeMapbox,
  onMouseMoveCapture: stopNativePropagationBeforeMapbox,
  onMouseUpCapture: stopNativePropagationBeforeMapbox,
  onPointerCancelCapture: stopNativePropagationBeforeMapbox,
  onPointerDownCapture: stopNativePropagationBeforeMapbox,
  onPointerMoveCapture: stopNativePropagationBeforeMapbox,
  onPointerUpCapture: stopNativePropagationBeforeMapbox,
};

interface StreetVertexDragState {
  pointerId: number;
  target: HTMLElement;
  labelId: string;
  index: number;
  startClientX: number;
  startClientY: number;
  startCoordinates: MapboxLngLatTuple;
  moved: boolean;
  map: MapboxMap;
  restoreDragPan: boolean;
}

interface StreetEditOverlayProps {
  label: MapStreetLabel;
  color: string;
  selected: boolean;
  armedIndex: number | null;
  map: MapboxMap | null;
  onArmVertex: (index: number) => void;
  onInsertVertex: (segmentIndex: number, coordinate: MapboxLngLatTuple) => void;
  onDeleteVertex: () => void;
  onHandlePointerDown: (event: ReactPointerEvent<HTMLDivElement>) => void;
  onHandlePointerMove: (event: ReactPointerEvent<HTMLDivElement>) => void;
  onHandlePointerEnd: (event: ReactPointerEvent<HTMLDivElement>) => void;
}

function roundStreetCoordinate(value: number): number {
  return Math.round(value * 1e9) / 1e9;
}

function streetVertexPointFromDrag(
  drag: StreetVertexDragState,
  event: { clientX: number; clientY: number },
): MapboxLngLatTuple {
  const start = drag.map.project({
    lng: drag.startCoordinates[0],
    lat: drag.startCoordinates[1],
  });
  const point = drag.map.unproject([
    start.x + event.clientX - drag.startClientX,
    start.y + event.clientY - drag.startClientY,
  ]);
  return [roundStreetCoordinate(point.lng), roundStreetCoordinate(point.lat)];
}

function streetSegmentMidpoint(
  map: MapboxMap | null,
  start: MapboxLngLatTuple,
  end: MapboxLngLatTuple,
): MapboxLngLatTuple {
  if (!map) {
    return [
      roundStreetCoordinate((start[0] + end[0]) / 2),
      roundStreetCoordinate((start[1] + end[1]) / 2),
    ];
  }
  const startPoint = map.project({ lng: start[0], lat: start[1] });
  const endPoint = map.project({ lng: end[0], lat: end[1] });
  const point = map.unproject([(startPoint.x + endPoint.x) / 2, (startPoint.y + endPoint.y) / 2]);
  return [roundStreetCoordinate(point.lng), roundStreetCoordinate(point.lat)];
}

function StreetEditOverlay({
  label,
  color,
  selected,
  armedIndex,
  map,
  onArmVertex,
  onInsertVertex,
  onDeleteVertex,
  onHandlePointerDown,
  onHandlePointerMove,
  onHandlePointerEnd,
}: StreetEditOverlayProps) {
  const armedVertex =
    armedIndex !== null && armedIndex >= 0 && armedIndex < label.path.length
      ? label.path[armedIndex]
      : undefined;
  const canDeleteVertex = label.path.length > 2;

  return (
    <>
      {label.path.map(([longitude, latitude], index) => (
        <Marker
          key={`${label.id}-vertex-${index}`}
          longitude={longitude}
          latitude={latitude}
          anchor="center"
          pitchAlignment="viewport"
          rotationAlignment="viewport"
          style={streetVertexMarkerStyle}
        >
          <div
            role="button"
            aria-label={`Select ${label.text} point ${index + 1}`}
            style={streetEditPointHitStyle}
            {...streetVertexControlCaptureProps}
            onClickCapture={(event) => {
              stopNativePropagationBeforeMapbox(event);
              event.preventDefault();
              event.stopPropagation();
              onArmVertex(index);
            }}
          >
            <div style={streetVertexDotStyle(armedIndex === index, selected, color)} />
          </div>
        </Marker>
      ))}
      {label.path.slice(0, -1).map((start, segmentIndex) => {
        const end = label.path[segmentIndex + 1];
        const midpoint = streetSegmentMidpoint(map, start, end);
        return (
          <Marker
            key={`${label.id}-midpoint-${segmentIndex}`}
            longitude={midpoint[0]}
            latitude={midpoint[1]}
            anchor="center"
            pitchAlignment="viewport"
            rotationAlignment="viewport"
            style={streetVertexMarkerStyle}
          >
            <div
              role="button"
              aria-label={`Add point to ${label.text}`}
              style={streetMidpointHitStyle}
              {...streetVertexControlCaptureProps}
              onClickCapture={(event) => {
                stopNativePropagationBeforeMapbox(event);
                event.preventDefault();
                event.stopPropagation();
                onInsertVertex(segmentIndex, midpoint);
              }}
            >
              <div style={{ ...streetMidpointDotStyle, borderColor: color, opacity: 0.6 }} />
            </div>
          </Marker>
        );
      })}
      {armedVertex ? (
        <Marker
          longitude={armedVertex[0]}
          latitude={armedVertex[1]}
          anchor="bottom"
          offset={[0, -40]}
          pitchAlignment="viewport"
          rotationAlignment="viewport"
          style={streetVertexMarkerStyle}
        >
          <button
            type="button"
            aria-label="Delete vertex"
            disabled={!canDeleteVertex}
            style={{
              ...streetDeleteButtonStyle,
              background: color,
              opacity: canDeleteVertex ? 1 : 0.45,
              cursor: canDeleteVertex ? "pointer" : "default",
            }}
            {...streetVertexControlCaptureProps}
            onClickCapture={(event) => {
              stopNativePropagationBeforeMapbox(event);
              event.preventDefault();
              event.stopPropagation();
              if (canDeleteVertex) {
                onDeleteVertex();
              }
            }}
          >
            Delete
          </button>
        </Marker>
      ) : null}
      {armedVertex ? (
        <Marker
          longitude={armedVertex[0]}
          latitude={armedVertex[1]}
          anchor="top"
          pitchAlignment="viewport"
          rotationAlignment="viewport"
          style={streetVertexMarkerStyle}
        >
          <div style={streetHandleRootStyle}>
            <div style={{ ...streetHandleStemStyle, background: color }} />
            <div
              style={{ ...streetHandleGripStyle, borderColor: color }}
              {...streetVertexControlCaptureProps}
              onPointerCancelCapture={onHandlePointerEnd}
              onPointerDownCapture={onHandlePointerDown}
              onPointerMoveCapture={onHandlePointerMove}
              onPointerUpCapture={onHandlePointerEnd}
            >
              <div style={{ ...streetHandleGripLineStyle, background: color }} />
              <div style={{ ...streetHandleGripLineStyle, background: color }} />
            </div>
          </div>
        </Marker>
      ) : null}
    </>
  );
}

interface MapExportSliderBinding {
  value: number;
  valueRef: { current: number };
  onIonInput: (event: { detail: { value: unknown } }) => void;
  onIonChange: (event: { detail: { value: unknown } }) => void;
  reset: () => void;
}

// State for a per-map export style slider. The stored value is mirrored into
// local state so the slider tracks live; while a local edit is still
// unpersisted, a stale stored value must not snap the slider back mid-drag.
function useMapExportSlider(
  stored: number,
  context: string,
  persist: (value: number) => void,
): MapExportSliderBinding {
  const [value, setValue] = useState(stored);
  const valueRef = useRef(stored);
  const dirtyRef = useRef(false);
  const contextRef = useRef(context);
  const persistRef = useRef(persist);
  persistRef.current = persist;

  useEffect(() => {
    if (contextRef.current !== context) {
      contextRef.current = context;
      dirtyRef.current = false;
    }
    if (dirtyRef.current && stored !== valueRef.current) {
      return;
    }
    dirtyRef.current = false;
    valueRef.current = stored;
    setValue(stored);
  }, [context, stored]);

  return {
    value,
    valueRef,
    onIonInput: (event) => {
      const next = event.detail.value;
      if (typeof next !== "number") {
        return;
      }
      dirtyRef.current = true;
      valueRef.current = next;
      setValue(next);
    },
    onIonChange: (event) => {
      const next = event.detail.value;
      if (typeof next !== "number") {
        return;
      }
      dirtyRef.current = true;
      valueRef.current = next;
      setValue(next);
      persistRef.current(next);
    },
    reset: () => {
      dirtyRef.current = false;
    },
  };
}

const canShareFiles = () =>
  typeof navigator !== "undefined" &&
  typeof navigator.canShare === "function" &&
  navigator.canShare({ files: [new File([], "map.png", { type: "image/png" })] });

const waitForMapExportOverlayHide = () =>
  new Promise<void>((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  });

export function MapExportModal({
  isOpen,
  onDidDismiss,
  accessToken,
  congregationId,
  selectedMap = null,
}: MapExportModalProps) {
  const { maps, isLoading, collection } = useMapPolygons(congregationId);
  const mapRow = useMemo<MapRow | null>(
    () => maps.find((row) => mapRowKey(row) === selectedMap) ?? null,
    [maps, selectedMap],
  );
  const bounds = useMemo(() => boundaryToBounds(mapRow?.boundary), [mapRow]);

  const { settings, updateSettings, store: settingsStore } = useSettings();
  const [streetLabels, setStreetLabels] = useState<MapStreetLabel[]>([]);
  const [draft, setDraft] = useState<StreetDraft | null>(null);
  const [editingStreetId, setEditingStreetId] = useState<string | null>(null);
  const [streetLinesEditable, setStreetLinesEditable] = useState(false);
  const [armedVertexIndex, setArmedVertexIndex] = useState<number | null>(null);
  const [capturingMapImage, setCapturingMapImage] = useState(false);
  const [showBlocks, setShowBlocks] = useState(true);
  const [showWalkways, setShowWalkways] = useState(true);
  const [showDoNotCalls, setShowDoNotCalls] = useState(false);
  const [showWeightPanel, setShowWeightPanel] = useState(false);
  const [savedView, setSavedView] = useState<MapExportView | null>(null);
  const [busy, setBusy] = useState(false);
  const [presentAlert] = useIonAlert();
  const mapRef = useRef<MapboxMap | null>(null);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const fittedMapKeyRef = useRef<string | null>(null);
  const pendingCameraMoveIdsRef = useRef<number[]>([]);
  const nextCameraMoveIdRef = useRef(0);
  const userMovedRef = useRef(false);
  const appliedStoredViewRef = useRef(false);
  const saveQueueRef = useRef<Promise<void>>(Promise.resolve());
  const streetLabelsRef = useRef<MapStreetLabel[]>([]);
  const streetVertexDragRef = useRef<StreetVertexDragState | null>(null);
  const armedVertexIndexRef = useRef<number | null>(null);
  const deleteArmedStreetVertexRef = useRef<() => void>(() => {});
  const northNeedleRef = useRef<SVGSVGElement | null>(null);
  const savedViewRef = useRef<MapExportView | null>(null);
  const savedViewContextRef = useRef<{
    congregationId: string | null;
    mapKey: string | null;
  } | null>(null);
  const setArmedStreetVertex = (index: number | null) => {
    armedVertexIndexRef.current = index;
    setArmedVertexIndex(index);
  };

  const drawing = draft !== null;

  // Street label geometry (name + line path) is shared data stored in
  // Supabase per map; only per-device visibility flags stay in settings.
  const mapKey = mapRow ? mapRowKey(mapRow) : null;
  const congregationKey = mapRow?.congregation_id ?? null;
  const labelMapId = mapRow?.id ?? null;
  const {
    rows: streetLabelRows,
    isLoading: streetLabelsLoading,
    collection: streetLabelCollection,
  } = useMapStreetLabelRows(isOpen ? labelMapId : null);
  const streetLabelRowsRef = useRef<MapStreetLabelRow[]>([]);
  useEffect(() => {
    streetLabelRowsRef.current = streetLabelRows;
  }, [streetLabelRows]);

  const storedLabelEntries = useMemo(
    () =>
      congregationKey && mapKey
        ? getMapStreetLabels(settings.mapStreetLabels, congregationKey, mapKey)
        : [],
    [settings.mapStreetLabels, congregationKey, mapKey],
  );
  const hiddenLabelIds = useMemo(
    () => new Set(storedLabelEntries.filter((entry) => entry.hidden === true).map((e) => e.id)),
    [storedLabelEntries],
  );
  const remoteStreetLabels = useMemo(
    () => streetLabelRowsToLabels(streetLabelRows),
    [streetLabelRows],
  );

  const storedStreetLabels = useMemo<MapStreetLabel[]>(() => {
    if (!congregationKey || !mapKey) {
      return [];
    }
    const applyHidden = (labels: MapStreetLabel[]) =>
      labels.map((label) => (hiddenLabelIds.has(label.id) ? { ...label, hidden: true } : label));
    const toLabel = (entry: MapStreetLabelSetting): MapStreetLabel | null =>
      entry.text !== undefined && entry.path !== undefined
        ? { id: entry.id, text: entry.text, path: entry.path }
        : null;
    if (!streetLabelCollection) {
      // Without a Supabase collection (e.g. a map row without an id) labels
      // keep living in settings like before.
      return applyHidden(
        storedLabelEntries.map(toLabel).filter((label): label is MapStreetLabel => label !== null),
      );
    }
    const remoteIds = new Set(remoteStreetLabels.map((label) => label.id));
    const pending = storedLabelEntries
      .map(toLabel)
      .filter((label): label is MapStreetLabel => label !== null && !remoteIds.has(label.id));
    return applyHidden([...remoteStreetLabels, ...pending]);
  }, [
    congregationKey,
    mapKey,
    streetLabelCollection,
    storedLabelEntries,
    hiddenLabelIds,
    remoteStreetLabels,
  ]);

  useEffect(() => {
    streetLabelsRef.current = storedStreetLabels;
    setStreetLabels(storedStreetLabels);
  }, [storedStreetLabels]);

  useEffect(() => {
    setEditingStreetId(null);
    setArmedStreetVertex(null);
  }, [mapKey]);

  // Camera state persists per map inside the settings document too, so the
  // view travels with settings export/import alongside the street labels.
  const storedView = useMemo(
    () =>
      congregationKey && mapKey
        ? getMapExportView(settings.mapExportViews, congregationKey, mapKey)
        : null,
    [settings.mapExportViews, congregationKey, mapKey],
  );
  const storedViewRef = useRef(storedView);
  storedViewRef.current = storedView;
  const viewContextRef = useRef<{ congregationId: string | null; mapKey: string | null }>({
    congregationId: null,
    mapKey: null,
  });
  viewContextRef.current = { congregationId: congregationKey, mapKey };

  // The map's very first camera: the saved export view when present, else the
  // boundary fitted to the viewport. Without this the map renders the default
  // whole-globe view and visibly jumps when `handleMapLoad` applies the camera.
  const initialViewState = useMemo<MapProps["initialViewState"]>(() => {
    const camera = getMapExportCamera(storedView);
    if (camera) {
      return {
        longitude: camera.center[0],
        latitude: camera.center[1],
        zoom: camera.zoom,
        bearing: camera.bearing,
        pitch: camera.pitch,
      };
    }
    if (bounds) {
      return {
        bounds: [
          [bounds[0], bounds[1]],
          [bounds[2], bounds[3]],
        ],
        fitBoundsOptions: { padding: 48 },
      };
    }
    return undefined;
  }, [storedView, bounds]);

  // `storedView` can contain only the export weight before a camera has been
  // saved. Keep a separate saved-view state so the camera controls and export
  // only use records that actually contain camera fields.
  useEffect(() => {
    const storedSavedView =
      congregationKey && mapKey && storedView && getMapExportCamera(storedView) ? storedView : null;
    if (storedSavedView) {
      savedViewRef.current = storedSavedView;
      savedViewContextRef.current = { congregationId: congregationKey, mapKey };
      setSavedView(storedSavedView);
      return;
    }
    const optimisticView = savedViewRef.current;
    const optimisticContext = savedViewContextRef.current;
    const keepOptimisticView =
      optimisticView &&
      getMapExportCamera(optimisticView) &&
      optimisticContext?.congregationId === congregationKey &&
      optimisticContext?.mapKey === mapKey;
    if (!keepOptimisticView) {
      savedViewRef.current = null;
      savedViewContextRef.current = null;
      setSavedView(null);
    }
  }, [congregationKey, mapKey, storedView]);

  const editingLabel = editingStreetId
    ? (streetLabels.find((label) => label.id === editingStreetId) ?? null)
    : null;

  useEffect(() => {
    if (!editingStreetId) {
      setArmedStreetVertex(null);
      return;
    }
    if (!editingLabel) {
      setArmedStreetVertex(null);
      setEditingStreetId(null);
      return;
    }
    if (
      armedVertexIndex !== null &&
      (armedVertexIndex < 0 || armedVertexIndex >= editingLabel.path.length)
    ) {
      setArmedStreetVertex(null);
    }
  }, [armedVertexIndex, editingLabel, editingStreetId]);

  const persistStreetLabels = (labels: MapStreetLabel[]) => {
    if (!congregationKey || !mapKey) {
      return;
    }
    const congId = congregationKey;
    const key = mapKey;
    const collection = streetLabelCollection;
    const mapId = labelMapId;
    saveQueueRef.current = saveQueueRef.current.then(async () => {
      try {
        const resolvedStore = settingsStore ?? (await getSettingsStore());
        const current = await resolvedStore.getSettings();
        const previousEntries = getMapStreetLabels(current.mapStreetLabels, congId, key);
        const canSyncLabel = (label: MapStreetLabel) =>
          collection !== null && mapId !== null && UUID_PATTERN.test(label.id);
        const entries: MapStreetLabelSetting[] = collection
          ? // Only visibility is stored on-device for remotely backed labels;
            // legacy text/path payloads are carried over until they are
            // migrated into Supabase. Labels that cannot sync keep their
            // current geometry locally instead.
            labels
              .map((label) => {
                const previous = previousEntries.find((entry) => entry.id === label.id);
                const entry: MapStreetLabelSetting = { id: label.id };
                if (label.hidden) {
                  entry.hidden = true;
                }
                if (canSyncLabel(label)) {
                  if (previous?.text !== undefined) {
                    entry.text = previous.text;
                  }
                  if (previous?.path !== undefined) {
                    entry.path = previous.path;
                  }
                } else {
                  entry.text = label.text;
                  entry.path = label.path;
                }
                return entry;
              })
              .filter(
                (entry) =>
                  entry.hidden === true || entry.text !== undefined || entry.path !== undefined,
              )
              .concat(
                // While remote rows are still loading, `labels` may be missing
                // entries whose hidden flags live only in settings; carry them
                // over so a persist cannot drop them.
                streetLabelsLoading
                  ? previousEntries
                      .filter(
                        (entry) =>
                          entry.hidden === true && !labels.some((label) => label.id === entry.id),
                      )
                      .map((entry) => ({ id: entry.id, hidden: true }))
                  : [],
              )
          : // Without a Supabase collection labels keep living in settings.
            labels.map((label) => ({
              id: label.id,
              text: label.text,
              path: label.path,
              ...(label.hidden ? { hidden: true } : {}),
            }));
        await updateSettings({
          mapStreetLabels: withMapStreetLabels(current.mapStreetLabels, congId, key, entries),
        });
        if (collection && mapId) {
          // Labels without a uuid id cannot be stored in Supabase; they stay
          // local-only instead of failing the whole sync.
          const syncable = labels.filter((label) => UUID_PATTERN.test(label.id));
          const plan = streetLabelSyncPlan(streetLabelRowsRef.current, syncable, mapId, congId);
          for (const row of plan.inserts) {
            const tx = collection.insert(row);
            await tx.isPersisted.promise;
          }
          for (const row of plan.updates) {
            const tx = collection.update(row.id, (draft) => {
              draft.position = row.position;
              draft.text = row.text;
              draft.path = row.path;
            });
            await tx.isPersisted.promise;
          }
          if (plan.deletes.length > 0) {
            const tx = collection.delete(plan.deletes);
            await tx.isPersisted.promise;
          }
        }
      } catch (error) {
        console.warn("Failed to save map street labels", error);
      }
    });
  };

  // One-time migration: labels saved in settings before street labels moved to
  // Supabase are inserted as rows, then their text/path payloads are stripped
  // from the per-device record (the hidden flag stays).
  const migratedStreetLabelsRef = useRef<string | null>(null);
  useEffect(() => {
    const contextKey = `${congregationKey ?? ""}:${mapKey ?? ""}`;
    if (
      !isOpen ||
      !streetLabelCollection ||
      !labelMapId ||
      !congregationKey ||
      !mapKey ||
      streetLabelsLoading ||
      migratedStreetLabelsRef.current === contextKey
    ) {
      return;
    }
    migratedStreetLabelsRef.current = contextKey;
    const congId = congregationKey;
    const key = mapKey;
    const collection = streetLabelCollection;
    const mapId = labelMapId;
    const remoteIds = new Set(streetLabelRows.map((row) => row.id));
    const migratedIds = new Set(remoteIds);
    const pending = storedLabelEntries.filter(
      (entry): entry is MapStreetLabelSetting & { text: string; path: [number, number][] } =>
        entry.text !== undefined &&
        entry.path !== undefined &&
        !remoteIds.has(entry.id) &&
        UUID_PATTERN.test(entry.id),
    );
    const stripMigratedPayloads = () => {
      saveQueueRef.current = saveQueueRef.current.then(async () => {
        try {
          const resolvedStore = settingsStore ?? (await getSettingsStore());
          const current = await resolvedStore.getSettings();
          const entries = getMapStreetLabels(current.mapStreetLabels, congId, key);
          const next = entries
            .map((entry): MapStreetLabelSetting => {
              if (!migratedIds.has(entry.id)) {
                return entry;
              }
              const { text: _text, path: _path, ...rest } = entry;
              return rest;
            })
            .filter(
              (entry) =>
                entry.hidden === true || entry.text !== undefined || entry.path !== undefined,
            );
          await updateSettings({
            mapStreetLabels: withMapStreetLabels(current.mapStreetLabels, congId, key, next),
          });
        } catch (error) {
          migratedStreetLabelsRef.current = null;
          console.warn("Failed to strip migrated map street labels", error);
        }
      });
    };
    if (pending.length === 0) {
      stripMigratedPayloads();
      return;
    }
    void (async () => {
      try {
        // Re-read settings before inserting: a persist may have removed a
        // pending label's payload (e.g. the user deleted it) while this
        // migration was in flight, and inserting it anyway would resurrect it.
        const resolvedStore = settingsStore ?? (await getSettingsStore());
        const current = await resolvedStore.getSettings();
        const freshEntries = getMapStreetLabels(current.mapStreetLabels, congId, key);
        const stillPending = new Set(
          freshEntries
            .filter((entry) => entry.text !== undefined && entry.path !== undefined)
            .map((entry) => entry.id),
        );
        // Skip ids that already became remote rows (e.g. inserted by a
        // concurrent persist) to avoid duplicate-key failures.
        const currentRowIds = new Set(streetLabelRowsRef.current.map((row) => row.id));
        const toInsert = pending.filter(
          (entry) => stillPending.has(entry.id) && !currentRowIds.has(entry.id),
        );
        let position = Math.max(-1, ...streetLabelRows.map((row) => row.position)) + 1;
        for (const entry of toInsert) {
          const tx = collection.insert({
            id: entry.id,
            map_id: mapId,
            congregation_id: congId,
            position: position++,
            text: entry.text,
            path: entry.path,
          });
          await tx.isPersisted.promise;
          migratedIds.add(entry.id);
        }
        stripMigratedPayloads();
      } catch (error) {
        // Allow the migration to retry on the next open/state change instead
        // of leaving legacy payloads in settings forever.
        migratedStreetLabelsRef.current = null;
        console.warn("Failed to migrate map street labels", error);
      }
    })();
  }, [
    isOpen,
    streetLabelCollection,
    labelMapId,
    congregationKey,
    mapKey,
    streetLabelsLoading,
    streetLabelRows,
    storedLabelEntries,
    settingsStore,
    updateSettings,
  ]);

  const updateStreetLabels = (next: MapStreetLabel[]) => {
    streetLabelsRef.current = next;
    setStreetLabels(next);
    persistStreetLabels(next);
  };

  const insertStreetVertex = (
    labelId: string,
    segmentIndex: number,
    coordinate: MapboxLngLatTuple,
  ) => {
    const insertIndex = segmentIndex + 1;
    updateStreetLabels(
      insertMapStreetLabelVertex(streetLabelsRef.current, labelId, insertIndex, coordinate),
    );
    const armed = armedVertexIndexRef.current;
    if (editingStreetId === labelId && armed !== null && insertIndex <= armed) {
      setArmedStreetVertex(armed + 1);
    }
  };

  const deleteArmedStreetVertex = () => {
    const index = armedVertexIndexRef.current;
    const id = editingStreetId;
    if (index === null || !id) {
      return;
    }
    const label = streetLabelsRef.current.find((entry) => entry.id === id);
    if (!label?.path[index] || label.path.length <= 2) {
      return;
    }
    updateStreetLabels(removeMapStreetLabelVertex(streetLabelsRef.current, id, index));
    setArmedStreetVertex(null);
  };
  deleteArmedStreetVertexRef.current = deleteArmedStreetVertex;

  const applyDraggedStreetVertex = (
    drag: StreetVertexDragState,
    event: { clientX: number; clientY: number },
  ) => {
    const point = streetVertexPointFromDrag(drag, event);
    const label = streetLabelsRef.current.find((entry) => entry.id === drag.labelId);
    const existing = label?.path[drag.index];
    if (existing && existing[0] === point[0] && existing[1] === point[1]) {
      return false;
    }
    const next = moveMapStreetLabelVertex(streetLabelsRef.current, drag.labelId, drag.index, point);
    streetLabelsRef.current = next;
    setStreetLabels(next);
    drag.moved = true;
    return true;
  };

  const onStreetHandlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    stopNativePropagationBeforeMapbox(event);
    const index = armedVertexIndexRef.current;
    const labelId = editingStreetId;
    if (
      index === null ||
      !labelId ||
      streetVertexDragRef.current ||
      !event.isPrimary ||
      (event.pointerType === "mouse" && event.button !== 0)
    ) {
      return;
    }
    const map = mapRef.current;
    const startCoordinates = streetLabelsRef.current.find((entry) => entry.id === labelId)?.path[
      index
    ];
    if (!map || !startCoordinates) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    const restoreDragPan = map.dragPan.isEnabled();
    if (restoreDragPan) {
      map.dragPan.disable();
    }
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      if (restoreDragPan) {
        map.dragPan.enable();
      }
      return;
    }
    streetVertexDragRef.current = {
      pointerId: event.pointerId,
      target: event.currentTarget,
      labelId,
      index,
      startClientX: event.clientX,
      startClientY: event.clientY,
      startCoordinates: [startCoordinates[0], startCoordinates[1]],
      moved: false,
      map,
      restoreDragPan,
    };
  };

  const onStreetHandlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = streetVertexDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) {
      return;
    }
    stopNativePropagationBeforeMapbox(event);
    event.preventDefault();
    event.stopPropagation();
    applyDraggedStreetVertex(drag, event);
  };

  const onStreetHandlePointerEnd = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = streetVertexDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) {
      return;
    }
    stopNativePropagationBeforeMapbox(event);
    event.preventDefault();
    event.stopPropagation();
    // pointercancel coordinates can be stale/zero; keep the last live position
    // instead of unprojecting a bogus point.
    if (event.type !== "pointercancel") {
      applyDraggedStreetVertex(drag, event);
    }
    streetVertexDragRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    if (drag.restoreDragPan) {
      drag.map.dragPan.enable();
    }
    if (drag.moved) {
      persistStreetLabels(streetLabelsRef.current);
    }
  };

  const persistMapView = (
    congId: string,
    key: string,
    resolveView: MapExportView | ((currentView: MapExportView | null) => MapExportView),
  ) => {
    saveQueueRef.current = saveQueueRef.current.then(async () => {
      try {
        const resolvedStore = settingsStore ?? (await getSettingsStore());
        const current = await resolvedStore.getSettings();
        const currentView = getMapExportView(current.mapExportViews, congId, key);
        const view = typeof resolveView === "function" ? resolveView(currentView) : resolveView;
        await updateSettings({
          mapExportViews: withMapExportView(current.mapExportViews, congId, key, view),
        });
      } catch (error) {
        console.warn("Failed to save map export view", error);
      }
    });
  };

  // Style settings ride on the per-map view record and can persist without a
  // saved camera. Each updater reads the latest stored record inside the save
  // queue so a slider change cannot overwrite a camera saved just before it.
  const persistViewField = (
    field:
      | "boundaryThickness"
      | "labelSize"
      | "lineOpacity"
      | "roadWidth"
      | "roadLabelSize"
      | "boxContentSize",
    value: number,
  ) => {
    const { congregationId: congId, mapKey: key } = viewContextRef.current;
    if (!congId || !key) {
      return;
    }
    persistMapView(congId, key, (currentView) => ({ ...currentView, [field]: value }));
  };
  const viewContext = JSON.stringify([congregationKey, mapKey]);
  // `weight` is legacy; it seeds the boundary/label sliders when the newer
  // per-map fields have not been saved yet.
  const boundaryThickness = useMapExportSlider(
    storedView?.boundaryThickness ?? storedView?.weight ?? MAP_EXPORT_WEIGHT_DEFAULT,
    viewContext,
    (value) => persistViewField("boundaryThickness", value),
  );
  const labelSize = useMapExportSlider(
    storedView?.labelSize ?? storedView?.weight ?? MAP_EXPORT_WEIGHT_DEFAULT,
    viewContext,
    (value) => persistViewField("labelSize", value),
  );
  const lineOpacity = useMapExportSlider(
    storedView?.lineOpacity ?? MAP_EXPORT_LINE_OPACITY_DEFAULT,
    viewContext,
    (value) => persistViewField("lineOpacity", value),
  );
  const roadWidth = useMapExportSlider(storedView?.roadWidth ?? 1, viewContext, (value) =>
    persistViewField("roadWidth", value),
  );
  const roadLabelSize = useMapExportSlider(
    storedView?.roadLabelSize ?? MAP_EXPORT_ROAD_LABEL_SIZE_DEFAULT,
    viewContext,
    (value) => persistViewField("roadLabelSize", value),
  );
  const boxContentSize = useMapExportSlider(storedView?.boxContentSize ?? 1, viewContext, (value) =>
    persistViewField("boxContentSize", value),
  );

  const handleCameraMoveEnd = () => {
    if (pendingCameraMoveIdsRef.current.length > 0) {
      pendingCameraMoveIdsRef.current.shift();
      return;
    }
    // Camera moves are preview-only until the user explicitly saves the view.
    userMovedRef.current = true;
  };

  // Restores the stored camera for the map, falling back to fitting the
  // boundary. Returns false when there is nothing to apply yet.
  const applyCamera = (map: MapboxMap, view: MapExportView | null, animate: boolean): boolean => {
    const camera = getMapExportCamera(view);
    // Each programmatic move is expected to produce exactly one moveend,
    // which handleCameraMoveEnd consumes instead of persisting. The timeout
    // releases the expectation if no moveend fires (e.g. camera unchanged).
    const expectMoveEnd = () => {
      const id = ++nextCameraMoveIdRef.current;
      pendingCameraMoveIdsRef.current.push(id);
      window.setTimeout(() => {
        pendingCameraMoveIdsRef.current = pendingCameraMoveIdsRef.current.filter(
          (pendingId) => pendingId !== id,
        );
      }, 1000);
    };
    if (camera) {
      expectMoveEnd();
      if (animate) {
        map.easeTo({ ...camera, duration: 300 });
      } else {
        map.jumpTo(camera);
      }
      return true;
    }
    if (bounds) {
      expectMoveEnd();
      map.fitBounds(bounds, { padding: 48, animate, duration: animate ? 300 : 0 });
      return true;
    }
    return false;
  };

  const applySavedViewOrBounds = (map: MapboxMap, animate: boolean) => {
    const view = savedViewRef.current;
    const hasSavedCamera = getMapExportCamera(view) !== null;
    const applied = applyCamera(map, view, animate);
    if (hasSavedCamera) {
      appliedStoredViewRef.current = true;
    } else if (applied) {
      userMovedRef.current = true;
    }
    return applied;
  };

  const saveMapView = () => {
    const map = mapRef.current;
    const { congregationId: congId, mapKey: key } = viewContextRef.current;
    if (!map || !congId || !key) {
      return;
    }
    const center = map.getCenter();
    const view: MapExportView = {
      center: [center.lng, center.lat],
      zoom: map.getZoom(),
      pitch: map.getPitch(),
      bearing: map.getBearing(),
      boundaryThickness: boundaryThickness.valueRef.current,
      labelSize: labelSize.valueRef.current,
      lineOpacity: lineOpacity.valueRef.current,
      roadWidth: roadWidth.valueRef.current,
      roadLabelSize: roadLabelSize.valueRef.current,
      boxContentSize: boxContentSize.valueRef.current,
    };
    savedViewRef.current = view;
    savedViewContextRef.current = { congregationId: congId, mapKey: key };
    setSavedView(view);
    // The camera on screen now matches the saved view, so a late-arriving
    // settings update must not move it again.
    appliedStoredViewRef.current = true;
    persistMapView(congId, key, view);
  };

  const goToMapView = () => {
    const map = mapRef.current;
    if (!map) {
      return;
    }
    applySavedViewOrBounds(map, true);
  };

  const handleMapLoad = (map: MapboxMap) => {
    mapRef.current = map;
    userMovedRef.current = false;
    appliedStoredViewRef.current = false;
    const storedCamera = getMapExportCamera(storedViewRef.current);
    if (applyCamera(map, storedViewRef.current, false) && mapKey) {
      fittedMapKeyRef.current = mapKey;
      appliedStoredViewRef.current = storedCamera !== null;
    }
    map.on("moveend", handleCameraMoveEnd);
    const updateNorthNeedle = () => {
      const needle = northNeedleRef.current;
      if (needle) {
        needle.style.transform = `rotate(${northArrowRotation(map)}deg)`;
      }
    };
    map.on("move", updateNorthNeedle);
    updateNorthNeedle();
  };

  // Re-fit when a different map is selected while the modal stays mounted.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isOpen || !mapKey || fittedMapKeyRef.current === mapKey) {
      return;
    }
    const storedCamera = getMapExportCamera(storedViewRef.current);
    // A stored view can be applied even without boundary bounds to fit.
    if (!bounds && !storedCamera) {
      return;
    }
    fittedMapKeyRef.current = mapKey;
    userMovedRef.current = false;
    appliedStoredViewRef.current = storedCamera !== null;
    applyCamera(map, storedViewRef.current, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bounds, isOpen, mapKey]);

  // Applies a stored view that only becomes available after the initial
  // camera was placed (e.g. settings finished loading late), unless the user
  // has already moved the camera.
  useEffect(() => {
    const map = mapRef.current;
    const storedCamera = getMapExportCamera(storedView);
    if (
      !map ||
      !isOpen ||
      !mapKey ||
      !storedCamera ||
      appliedStoredViewRef.current ||
      userMovedRef.current ||
      fittedMapKeyRef.current !== mapKey
    ) {
      return;
    }
    appliedStoredViewRef.current = true;
    applyCamera(map, storedView, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storedView, isOpen, mapKey]);

  // While drawing a street name, taps add path vertices; panning and
  // double-tap zoom are suspended so taps land as points.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isOpen || !drawing) {
      return;
    }
    const canvas = map.getCanvas();
    const previousCursor = canvas.style.cursor;
    canvas.style.cursor = "crosshair";
    map.dragPan.disable();
    map.doubleClickZoom.disable();
    const onClick = (event: MapMouseEvent) => {
      const point: MapboxLngLatTuple = [event.lngLat.lng, event.lngLat.lat];
      setDraft((current) => (current ? { ...current, path: [...current.path, point] } : current));
    };
    map.on("click", onClick);
    return () => {
      map.off("click", onClick);
      canvas.style.cursor = previousCursor;
      map.dragPan.enable();
      map.doubleClickZoom.enable();
    };
  }, [drawing, isOpen]);

  // Tapping empty map space disarms the selected street vertex, matching the
  // boundary editor where selection controls dismiss on map click.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isOpen || !editingStreetId || drawing) {
      return;
    }
    const onClick = () => {
      setArmedStreetVertex(null);
      setEditingStreetId(null);
    };
    map.on("click", onClick);
    return () => {
      map.off("click", onClick);
    };
  }, [drawing, editingStreetId, isOpen]);

  // Delete/Backspace removes the armed vertex, like the boundary editor.
  useEffect(() => {
    if (!isOpen || !editingStreetId) {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Delete" && event.key !== "Backspace") {
        return;
      }
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (armedVertexIndexRef.current === null) {
        return;
      }
      event.preventDefault();
      deleteArmedStreetVertexRef.current();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [editingStreetId, isOpen]);

  const releaseStreetVertexDrag = () => {
    const drag = streetVertexDragRef.current;
    if (!drag) {
      return;
    }
    streetVertexDragRef.current = null;
    try {
      if (drag.target.hasPointerCapture(drag.pointerId)) {
        drag.target.releasePointerCapture(drag.pointerId);
      }
    } catch {
      // The handle may already have been removed from the document.
    }
    if (drag.restoreDragPan) {
      drag.map.dragPan.enable();
    }
    if (drag.moved) {
      persistStreetLabels(streetLabelsRef.current);
    }
  };

  useEffect(
    () => () => {
      const drag = streetVertexDragRef.current;
      streetVertexDragRef.current = null;
      if (!drag) {
        return;
      }
      try {
        if (drag.target.hasPointerCapture(drag.pointerId)) {
          drag.target.releasePointerCapture(drag.pointerId);
        }
      } catch {
        // The handle may already have been removed from the document.
      }
      if (drag.restoreDragPan) {
        drag.map.dragPan.enable();
      }
    },
    [],
  );

  const toggleStreetLinesEditable = (editable: boolean) => {
    setStreetLinesEditable(editable);
    if (!editable) {
      releaseStreetVertexDrag();
      setArmedStreetVertex(null);
      setEditingStreetId(null);
    }
  };

  const resetState = () => {
    releaseStreetVertexDrag();
    setDraft(null);
    setEditingStreetId(null);
    setStreetLinesEditable(false);
    setArmedStreetVertex(null);
    setCapturingMapImage(false);
    setShowBlocks(true);
    setShowWalkways(true);
    setShowDoNotCalls(false);
    setShowWeightPanel(false);
    boundaryThickness.reset();
    labelSize.reset();
    lineOpacity.reset();
    roadWidth.reset();
    roadLabelSize.reset();
    boxContentSize.reset();
    setBusy(false);
  };

  const handleDismiss = () => {
    resetState();
    onDidDismiss();
  };

  const promptStreetName = (label?: MapStreetLabel) => {
    const editing = label !== undefined;
    void presentAlert({
      header: editing ? "Edit Street Name" : "Street Name",
      inputs: [
        {
          name: "name",
          type: "text",
          value: label?.text ?? "",
          placeholder: "Street name",
        },
      ],
      buttons: [
        { text: "Cancel", role: "cancel" },
        {
          text: editing ? "Save" : "Draw",
          handler: (data: Record<string, string>) => {
            const text = (data.name ?? "").trim();
            if (!text) {
              return false;
            }
            if (label) {
              updateStreetLabels(
                updateMapStreetLabel(streetLabelsRef.current, label.id, (entry) => ({
                  ...entry,
                  text,
                })),
              );
              return;
            }
            setDraft({ text, path: [] });
          },
        },
      ],
    });
  };

  const finishDraft = () => {
    if (!draft || draft.path.length < 2) {
      return;
    }
    const id = crypto.randomUUID();
    updateStreetLabels([...streetLabelsRef.current, { id, text: draft.text, path: draft.path }]);
    setStreetLinesEditable(true);
    setEditingStreetId(id);
    setArmedStreetVertex(null);
    setDraft(null);
  };

  const toggleStreetLabelVisibility = (label: MapStreetLabel) => {
    updateStreetLabels(
      updateMapStreetLabel(streetLabelsRef.current, label.id, (entry) => ({
        ...entry,
        hidden: !entry.hidden,
      })),
    );
  };

  const removeStreetLabel = (label: MapStreetLabel) => {
    void presentAlert({
      header: "Remove Street",
      message: `Remove "${label.text}"? This cannot be undone.`,
      buttons: [
        { text: "Cancel", role: "cancel" },
        {
          text: "Remove",
          role: "destructive",
          handler: () => {
            if (editingStreetId === label.id) {
              setEditingStreetId(null);
            }
            updateStreetLabels(streetLabelsRef.current.filter((entry) => entry.id !== label.id));
          },
        },
      ],
    });
  };

  const exportImage = async (share: boolean, upload = false) => {
    const map = mapRef.current;
    if (!map || !mapRow || busy) {
      return;
    }
    setBusy(true);
    setCapturingMapImage(true);
    try {
      if (editingStreetId) {
        await waitForMapExportOverlayHide();
      }
      applySavedViewOrBounds(map, true);
      // The exported image is cropped to the on-screen 16:9 frame. Measure it
      // against the map container so CSS pixels can be scaled into canvas
      // pixels inside captureMapImage.
      const containerRect = map.getContainer().getBoundingClientRect();
      const frameRect = frameRef.current?.getBoundingClientRect();
      // getBoundingClientRect returns the border box; shrink by the frame's
      // border so the crop matches the content visible inside the outline.
      const frame =
        frameRect && frameRect.width > 0 && frameRect.height > 0
          ? {
              x: frameRect.left - containerRect.left + FRAME_BORDER_WIDTH,
              y: frameRect.top - containerRect.top + FRAME_BORDER_WIDTH,
              width: frameRect.width - FRAME_BORDER_WIDTH * 2,
              height: frameRect.height - FRAME_BORDER_WIDTH * 2,
            }
          : undefined;
      const blob = await captureMapImage(
        map,
        {
          title: mapRow.name,
          details: mapRow.details,
          boxContentSize: boxContentSize.valueRef.current,
        },
        frame,
      );
      const filename = mapImageFilename(mapRow.name);
      if (upload) {
        if (!collection) throw new Error("Maps are unavailable.");
        await uploadMapImage(blob, mapRow, collection);
        void presentAlert({
          header: "Image Saved",
          message: "The exported image is now available in the app.",
          buttons: ["OK"],
        });
      } else if (share) {
        await shareImageBlob(blob, filename, mapRow.name);
      } else {
        downloadImageBlob(blob, filename);
      }
    } catch (error) {
      // Dismissing the share sheet rejects with AbortError — not a failure.
      if ((error as Error).name === "AbortError") {
        return;
      }
      console.warn("Failed to export map image", error);
      void presentAlert({
        header: "Export Failed",
        message: upload
          ? "The map image could not be saved to Supabase. Please try again."
          : "The map image could not be created.",
        buttons: ["OK"],
      });
    } finally {
      setCapturingMapImage(false);
      setBusy(false);
    }
  };

  const detailsText = mapRow?.details?.trim() ?? "";
  const savedCamera = getMapExportCamera(savedView);
  const canShareMapImage = canShareFiles();

  return (
    <IonModal
      isOpen={isOpen}
      onDidDismiss={handleDismiss}
      style={{ "--width": "100%", "--height": "100%" }}
    >
      <IonHeader>
        <IonToolbar>
          {mapRow ? (
            <IonButtons slot="start">
              <IonButton
                onClick={() => void exportImage(false, true)}
                disabled={busy || !collection || !mapRow.id}
                aria-label="Save map image to Supabase"
              >
                <IonIcon slot="icon-only" icon={cloudUploadOutline} />
              </IonButton>
              <IonButton
                onClick={() => void exportImage(false)}
                disabled={busy}
                aria-label="Download map image"
              >
                <IonIcon slot="icon-only" icon={downloadOutline} />
              </IonButton>
              {canShareMapImage ? (
                <IonButton
                  onClick={() => void exportImage(true)}
                  disabled={busy}
                  aria-label="Share map image"
                >
                  <IonIcon slot="icon-only" icon={shareOutline} />
                </IonButton>
              ) : null}
            </IonButtons>
          ) : null}
          <IonTitle>Export {mapRow?.name ?? "Map"}</IonTitle>
          <IonButtons slot="end">
            <IonButton onClick={handleDismiss} aria-label="Close export preview">
              <IonIcon slot="icon-only" icon={closeOutline} />
            </IonButton>
          </IonButtons>
        </IonToolbar>
      </IonHeader>
      <IonContent scrollY={false}>
        {!selectedMap ? (
          <div style={{ padding: 24 }}>
            <IonNote color="medium">No map selected</IonNote>
          </div>
        ) : isLoading && !mapRow ? (
          <div style={{ display: "flex", justifyContent: "center", padding: "48px 16px" }}>
            <IonSpinner />
          </div>
        ) : !mapRow ? (
          <div style={{ padding: 24 }}>
            <IonNote color="medium">The selected map is unavailable</IonNote>
          </div>
        ) : (
          <>
            <MapView
              accessToken={accessToken}
              mapStyle={MAPBOX_LIGHT_STYLE}
              initialViewState={initialViewState}
              maxPitch={0}
              showGeolocateControl={false}
              showNavigationControl={false}
              onLoad={handleMapLoad}
            >
              <MapExportLayer
                mapRow={mapRow}
                streetLabels={streetLabels}
                draftPath={draft?.path ?? null}
                editingStreetId={capturingMapImage ? null : editingStreetId}
                showStreetLines={streetLinesEditable && !drawing && !capturingMapImage}
                showBlocks={showBlocks}
                showWalkways={showWalkways}
                boundaryThickness={boundaryThickness.value}
                labelSize={labelSize.value}
                lineOpacity={lineOpacity.value}
                roadWidth={roadWidth.value}
                roadLabelSize={roadLabelSize.value}
              />
              {streetLinesEditable && !drawing && !capturingMapImage
                ? streetLabels.map((label, index) => (
                    <StreetEditOverlay
                      key={label.id}
                      label={label}
                      color={
                        MAP_EDIT_MULTICOLOR_PALETTE[index % MAP_EDIT_MULTICOLOR_PALETTE.length]
                      }
                      selected={label.id === editingStreetId}
                      armedIndex={label.id === editingStreetId ? armedVertexIndex : null}
                      map={mapRef.current}
                      onArmVertex={(index) => {
                        releaseStreetVertexDrag();
                        setEditingStreetId(label.id);
                        setArmedStreetVertex(index);
                      }}
                      onInsertVertex={(segmentIndex, coordinate) =>
                        insertStreetVertex(label.id, segmentIndex, coordinate)
                      }
                      onDeleteVertex={deleteArmedStreetVertex}
                      onHandlePointerDown={onStreetHandlePointerDown}
                      onHandlePointerMove={onStreetHandlePointerMove}
                      onHandlePointerEnd={onStreetHandlePointerEnd}
                    />
                  ))
                : null}
              {showDoNotCalls ? <DoNotCallSource onSelect={() => {}} /> : null}
            </MapView>
            {/* Centered 16:9 frame: everything inside it is what gets exported.
                containerType makes cqw/cqh units resolve against this wrapper so
                the frame keeps its ratio at any viewport size. While drawing or
                editing street names the outline and dim are hidden so the
                vertex handles stay clear, but the frame stays mounted at the
                same size so the export crop still resolves. */}
            <div
              aria-hidden="true"
              style={{
                position: "absolute",
                inset: 0,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                containerType: "size",
                pointerEvents: "none",
              }}
            >
              <div
                ref={frameRef}
                style={{
                  width: "min(100cqw, 177.78cqh)",
                  height: "min(100cqh, 56.25cqw)",
                  border: `${FRAME_BORDER_WIDTH}px solid ${
                    drawing || editingLabel ? "transparent" : "rgba(255, 255, 255, 0.9)"
                  }`,
                  borderRadius: 4,
                  boxShadow: drawing || editingLabel ? "none" : "0 0 0 9999px rgba(0, 0, 0, 0.25)",
                  position: "relative",
                }}
              >
                {/* Info box anchored inside the frame so the preview matches the
                    exported image, where it is drawn at the same 12px offset. */}
                <div
                  style={{
                    ...overlayPanelStyle,
                    background: capturingMapImage
                      ? "rgba(255, 255, 255, 0.94)"
                      : overlayPanelStyle.background,
                    top: 12,
                    left: 12,
                    maxWidth: "78%",
                    padding: `${10 * boxContentSize.value}px ${14 * boxContentSize.value}px`,
                    display: "flex",
                    alignItems: "baseline",
                    gap: 12 * boxContentSize.value,
                    overflow: "hidden",
                    paddingBottom: 4 * boxContentSize.value,
                    lineHeight: 1.1,
                    whiteSpace: "nowrap",
                  }}
                >
                  <span
                    style={{
                      fontWeight: 700,
                      fontSize: 44 * boxContentSize.value,
                      color: "#111827",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      minWidth: 0,
                    }}
                  >
                    {mapRow.name}
                  </span>
                  {detailsText ? (
                    <span
                      style={{
                        fontSize: 32 * boxContentSize.value,
                        color: "#4b5563",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        minWidth: 0,
                      }}
                    >
                      {detailsText}
                    </span>
                  ) : null}
                  <div style={{ alignSelf: "center", textAlign: "center", flexShrink: 0 }}>
                    <div
                      style={{
                        fontWeight: 700,
                        fontSize: 11 * boxContentSize.value,
                        color: "#111827",
                        lineHeight: 1.2,
                      }}
                    >
                      N
                    </div>
                    <svg
                      ref={northNeedleRef}
                      width={26 * boxContentSize.value}
                      height={26 * boxContentSize.value}
                      viewBox="0 0 26 26"
                      aria-hidden="true"
                      style={{ ...northNeedleStyle, marginTop: 2 * boxContentSize.value }}
                    >
                      <path d="M13 1 L17.4 12.2 L13 8.6 L8.6 12.2 Z" fill="#111827" />
                      <line
                        x1="13"
                        y1="8.6"
                        x2="13"
                        y2="23"
                        stroke="#111827"
                        strokeWidth="2"
                        strokeLinecap="round"
                      />
                    </svg>
                  </div>
                </div>
                <span
                  style={{
                    display: drawing || editingLabel ? "none" : undefined,
                    position: "absolute",
                    right: 6,
                    bottom: 4,
                    fontSize: 11,
                    fontWeight: 600,
                    color: "rgba(255, 255, 255, 0.9)",
                    textShadow: "0 1px 2px rgba(0, 0, 0, 0.6)",
                  }}
                >
                  16:9
                </span>
              </div>
            </div>
            {!drawing && !editingLabel && !capturingMapImage ? (
              <IonFab
                slot="fixed"
                vertical="bottom"
                horizontal="start"
                style={{
                  bottom: "calc(var(--ion-safe-area-bottom, 0px) + 64px)",
                  left: "calc(var(--ion-safe-area-left, 0px) + 16px)",
                }}
              >
                <IonFabButton
                  aria-label={savedCamera ? "Zoom to saved map view" : "Zoom to map boundary"}
                  disabled={busy || (!savedCamera && !bounds)}
                  color="medium"
                  onClick={goToMapView}
                >
                  <IonIcon icon={locateOutline} />
                </IonFabButton>
                <IonFabButton
                  aria-label="Map export options"
                  aria-pressed={showWeightPanel}
                  color={showWeightPanel ? "primary" : "medium"}
                  onClick={() => setShowWeightPanel((current) => !current)}
                >
                  <IonIcon icon={optionsOutline} />
                </IonFabButton>
                {streetLabels.length > 0 && !showWeightPanel ? (
                  <IonFabButton
                    aria-label="Toggle street line editing"
                    aria-pressed={streetLinesEditable}
                    color={streetLinesEditable ? "primary" : "medium"}
                    onClick={() => toggleStreetLinesEditable(!streetLinesEditable)}
                  >
                    <IonIcon icon={moveOutline} />
                  </IonFabButton>
                ) : null}
              </IonFab>
            ) : null}
            {!drawing && !editingLabel ? (
              <div
                style={{
                  ...overlayPanelStyle,
                  top: "calc(var(--ion-safe-area-top, 0px) + 12px)",
                  right: "calc(var(--ion-safe-area-right, 0px) + 12px)",
                  display: "flex",
                  flexDirection: "column",
                  gap: 6,
                  maxHeight: "50%",
                  overflow: "hidden",
                }}
              >
                <MonthHeader label="Street Names" paddingTop={0} paddingX={0} />
                {streetLabels.length > 0 ? (
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: 2,
                      minHeight: 0,
                      overflowY: "auto",
                    }}
                  >
                    {streetLabels.map((label, index) => (
                      <div
                        key={label.id}
                        style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13 }}
                      >
                        <button
                          type="button"
                          aria-label={`Select ${label.text} line`}
                          aria-pressed={editingStreetId === label.id}
                          onClick={() => {
                            releaseStreetVertexDrag();
                            setStreetLinesEditable(true);
                            setEditingStreetId(label.id);
                            setArmedStreetVertex(null);
                          }}
                          style={{
                            width: 18,
                            height: 18,
                            flexShrink: 0,
                            padding: 0,
                            background:
                              MAP_EDIT_MULTICOLOR_PALETTE[
                                index % MAP_EDIT_MULTICOLOR_PALETTE.length
                              ],
                            border: "2px solid white",
                            outline: editingStreetId === label.id ? "2px solid #111827" : "none",
                            opacity: label.hidden ? 0.4 : 1,
                            cursor: "pointer",
                          }}
                        />
                        <span
                          style={{
                            color: label.hidden ? "#6b7280" : "#111827",
                            flex: 1,
                            textDecoration: label.hidden ? "line-through" : "none",
                          }}
                        >
                          {label.text}
                        </span>
                        <IonButton
                          fill="clear"
                          size="small"
                          aria-label={`${label.hidden ? "Show" : "Hide"} ${label.text}`}
                          aria-pressed={label.hidden === true}
                          onClick={() => toggleStreetLabelVisibility(label)}
                          style={{
                            margin: 0,
                            height: 24,
                            "--padding-start": "4px",
                            "--padding-end": "4px",
                          }}
                        >
                          <IonIcon
                            slot="icon-only"
                            icon={label.hidden ? eyeOffOutline : eyeOutline}
                            color={label.hidden ? "medium" : undefined}
                          />
                        </IonButton>
                        <IonButton
                          fill="clear"
                          size="small"
                          aria-label={`Edit ${label.text}`}
                          onClick={() => promptStreetName(label)}
                          style={{
                            margin: 0,
                            height: 24,
                            "--padding-start": "4px",
                            "--padding-end": "4px",
                          }}
                        >
                          <IonIcon slot="icon-only" icon={pencilOutline} />
                        </IonButton>
                        <IonButton
                          fill="clear"
                          size="small"
                          aria-label={`Remove ${label.text}`}
                          onClick={() => removeStreetLabel(label)}
                          style={{
                            margin: 0,
                            height: 24,
                            "--padding-start": "4px",
                            "--padding-end": "4px",
                          }}
                        >
                          <IonIcon slot="icon-only" icon={trashOutline} color="danger" />
                        </IonButton>
                      </div>
                    ))}
                  </div>
                ) : null}
                <IonButton
                  color="primary"
                  fill="clear"
                  size="small"
                  onClick={() => promptStreetName()}
                  style={{ margin: 0, alignSelf: "flex-start" }}
                >
                  + Add Street
                </IonButton>
              </div>
            ) : null}
            {showWeightPanel && !drawing && !editingLabel ? (
              <div
                style={{
                  ...overlayPanelStyle,
                  left: "50%",
                  transform: "translateX(-50%)",
                  bottom: "calc(var(--ion-safe-area-bottom, 0px) + 72px)",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "stretch",
                  gap: 10,
                  width: 300,
                  zIndex: 2,
                }}
              >
                {(
                  [
                    {
                      label: "Boundary",
                      slider: boundaryThickness,
                      min: MAP_EXPORT_WEIGHT_MIN,
                      max: MAP_EXPORT_WEIGHT_MAX,
                      step: 0.1,
                    },
                    {
                      label: "Labels",
                      slider: labelSize,
                      min: MAP_EXPORT_WEIGHT_MIN,
                      max: MAP_EXPORT_WEIGHT_MAX,
                      step: 0.1,
                    },
                    {
                      label: "Line Opacity",
                      slider: lineOpacity,
                      min: MAP_EXPORT_LINE_OPACITY_MIN,
                      max: MAP_EXPORT_LINE_OPACITY_MAX,
                      step: 0.05,
                    },
                    { label: "Road Width", slider: roadWidth, min: 1, max: 4, step: 0.1 },
                    {
                      label: "Road Labels",
                      slider: roadLabelSize,
                      min: MAP_EXPORT_ROAD_LABEL_SIZE_MIN,
                      max: MAP_EXPORT_ROAD_LABEL_SIZE_MAX,
                      step: 0.05,
                    },
                    {
                      label: "Box Contents",
                      slider: boxContentSize,
                      min: 0.5,
                      max: 2,
                      step: 0.1,
                    },
                  ] as const
                ).map(({ label, slider, min, max, step }) => (
                  <div key={label} style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <span
                      style={{ fontSize: 13, color: "#111827", whiteSpace: "nowrap", width: 120 }}
                    >
                      {label} {Math.round(slider.value * 100)}%
                    </span>
                    <IonRange
                      aria-label={label}
                      min={min}
                      max={max}
                      step={step}
                      value={slider.value}
                      onIonInput={slider.onIonInput}
                      onIonChange={slider.onIonChange}
                      style={{ flex: 1, minWidth: 0, padding: "0 0 0 6px" }}
                    />
                  </div>
                ))}
                <IonItem
                  lines="none"
                  style={{
                    "--background": "transparent",
                    "--padding-start": "0",
                    "--inner-padding-end": "0",
                    margin: 0,
                    minHeight: 36,
                  }}
                >
                  <IonLabel style={{ fontSize: 13, whiteSpace: "nowrap" }}>Blocks</IonLabel>
                  <IonToggle
                    slot="end"
                    checked={showBlocks}
                    onIonChange={(event) => setShowBlocks(event.detail.checked)}
                    aria-label="Show Blocks"
                  />
                </IonItem>
                <IonItem
                  lines="none"
                  style={{
                    "--background": "transparent",
                    "--padding-start": "0",
                    "--inner-padding-end": "0",
                    margin: 0,
                    minHeight: 36,
                  }}
                >
                  <IonLabel style={{ fontSize: 13, whiteSpace: "nowrap" }}>Walkways</IonLabel>
                  <IonToggle
                    slot="end"
                    checked={showWalkways}
                    onIonChange={(event) => setShowWalkways(event.detail.checked)}
                    aria-label="Show Walkways"
                  />
                </IonItem>
                <IonItem
                  lines="none"
                  style={{
                    "--background": "transparent",
                    "--padding-start": "0",
                    "--inner-padding-end": "0",
                    margin: 0,
                    minHeight: 36,
                  }}
                >
                  <IonLabel style={{ fontSize: 13, whiteSpace: "nowrap" }}>Do Not Calls</IonLabel>
                  <IonToggle
                    slot="end"
                    checked={showDoNotCalls}
                    onIonChange={(event) => setShowDoNotCalls(event.detail.checked)}
                    aria-label="Show Do Not Calls"
                  />
                </IonItem>
                <IonButton
                  size="small"
                  disabled={busy}
                  onClick={saveMapView}
                  expand="block"
                  style={{ margin: 0 }}
                >
                  <IonIcon slot="start" icon={saveOutline} />
                  Save View
                </IonButton>
              </div>
            ) : null}
            {drawing || editingLabel ? (
              <div style={toolbarStyle}>
                {drawing ? (
                  <>
                    <IonNote
                      style={{ color: "#fff", fontSize: 12, padding: "0 6px", maxWidth: 160 }}
                    >
                      {draft.text}: tap to add points
                    </IonNote>
                    <IonButton
                      shape="round"
                      aria-label="Undo point"
                      disabled={draft.path.length === 0}
                      onClick={() =>
                        setDraft((current) =>
                          current ? { ...current, path: current.path.slice(0, -1) } : current,
                        )
                      }
                      style={toolbarButtonStyle}
                    >
                      <IonIcon slot="icon-only" icon={arrowUndoOutline} />
                    </IonButton>
                    <IonButton
                      shape="round"
                      aria-label="Done drawing street name"
                      disabled={draft.path.length < 2}
                      onClick={finishDraft}
                      style={toolbarButtonStyle}
                    >
                      <IonIcon slot="icon-only" icon={checkmarkOutline} />
                    </IonButton>
                    <IonButton
                      shape="round"
                      aria-label="Cancel drawing street name"
                      onClick={() => setDraft(null)}
                      style={toolbarButtonStyle}
                    >
                      <IonIcon slot="icon-only" icon={closeOutline} />
                    </IonButton>
                  </>
                ) : editingLabel ? (
                  <>
                    <IonNote
                      style={{ color: "#fff", fontSize: 12, padding: "0 6px", maxWidth: 200 }}
                    >
                      {editingLabel.text}: tap a point, then drag its handle
                    </IonNote>
                    <IonButton
                      shape="round"
                      aria-label="Edit street name"
                      onClick={() => promptStreetName(editingLabel)}
                      style={toolbarButtonStyle}
                    >
                      <IonIcon slot="icon-only" icon={textOutline} />
                    </IonButton>
                    <IonButton
                      shape="round"
                      aria-label={`Remove ${editingLabel.text}`}
                      onClick={() => removeStreetLabel(editingLabel)}
                      style={toolbarButtonStyle}
                    >
                      <IonIcon slot="icon-only" icon={trashOutline} color="danger" />
                    </IonButton>
                    <IonButton
                      shape="round"
                      aria-label="Done editing street name"
                      onClick={() => {
                        releaseStreetVertexDrag();
                        setArmedStreetVertex(null);
                        setEditingStreetId(null);
                      }}
                      style={toolbarButtonStyle}
                    >
                      <IonIcon slot="icon-only" icon={checkmarkOutline} />
                    </IonButton>
                  </>
                ) : null}
              </div>
            ) : null}
          </>
        )}
      </IonContent>
    </IonModal>
  );
}
