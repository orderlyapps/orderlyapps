import type { Map as MapboxMap, Point } from "mapbox-gl";

import type { MapboxLngLatTuple } from "./schema.ts";

export const MAP_LONG_PRESS_MS = 500;
export const MAP_LONG_PRESS_MOVE_PX = 12;

// A long-press is followed by a click on most browsers; the marker layers use
// this to ignore that trailing click so the details alert does not open on top
// of the location action sheet.
const CLICK_SUPPRESS_MS = 800;
const CLICK_SUPPRESS_PX = 24;

let suppressedClick: { x: number; y: number; at: number } | null = null;

export function isSuppressedMapClick(point: Point, now = Date.now()): boolean {
  const click = suppressedClick;
  if (!click) {
    return false;
  }
  if (now - click.at > CLICK_SUPPRESS_MS) {
    suppressedClick = null;
    return false;
  }
  return Math.hypot(point.x - click.x, point.y - click.y) <= CLICK_SUPPRESS_PX;
}

// Attaches pointer listeners to the map canvas and reports the coordinates
// under the finger after the pointer is held still for MAP_LONG_PRESS_MS.
// `shouldHandle` is checked when the press completes so a map without a
// long-press consumer neither fires nor suppresses the trailing click.
export function attachMapLongPress(
  map: MapboxMap,
  onLongPress: (coordinates: MapboxLngLatTuple) => void,
  shouldHandle: () => boolean = () => true,
): () => void {
  const canvas = map.getCanvas();
  const container = map.getContainer();
  let timer: number | null = null;
  let startX = 0;
  let startY = 0;
  let tracking = false;

  const clearTimer = () => {
    if (timer !== null) {
      window.clearTimeout(timer);
      timer = null;
    }
  };

  const stopTracking = () => {
    clearTimer();
    tracking = false;
  };

  const fire = () => {
    timer = null;
    tracking = false;
    if (!shouldHandle()) {
      return;
    }
    const rect = container.getBoundingClientRect();
    const x = startX - rect.left;
    const y = startY - rect.top;
    const lngLat = map.unproject([x, y]);
    suppressedClick = { x, y, at: Date.now() };
    onLongPress([lngLat.lng, lngLat.lat]);
  };

  const onPointerDown = (event: PointerEvent) => {
    if (event.pointerType === "mouse" && event.button !== 0) {
      return;
    }
    tracking = true;
    startX = event.clientX;
    startY = event.clientY;
    clearTimer();
    timer = window.setTimeout(fire, MAP_LONG_PRESS_MS);
  };

  const onPointerMove = (event: PointerEvent) => {
    if (!tracking || timer === null) {
      return;
    }
    if (Math.hypot(event.clientX - startX, event.clientY - startY) > MAP_LONG_PRESS_MOVE_PX) {
      stopTracking();
    }
  };

  const onPointerUp = () => stopTracking();
  const onPointerCancel = () => stopTracking();
  const onPointerLeave = () => stopTracking();

  const onContextMenu = (event: Event) => {
    // The map has no context menu; suppressing it keeps touch long-presses
    // from surfacing the browser's native menu.
    event.preventDefault();
  };

  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("pointercancel", onPointerCancel);
  canvas.addEventListener("pointerleave", onPointerLeave);
  canvas.addEventListener("contextmenu", onContextMenu);

  return () => {
    stopTracking();
    canvas.removeEventListener("pointerdown", onPointerDown);
    canvas.removeEventListener("pointermove", onPointerMove);
    canvas.removeEventListener("pointerup", onPointerUp);
    canvas.removeEventListener("pointercancel", onPointerCancel);
    canvas.removeEventListener("pointerleave", onPointerLeave);
    canvas.removeEventListener("contextmenu", onContextMenu);
  };
}
