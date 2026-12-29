import type { Map as MapboxMap } from "mapbox-gl";

export interface MapImageInfo {
  title: string;
  details?: string | null;
  boxContentSize?: number;
}

// Crop region in CSS pixels relative to the map container, e.g. the on-screen
// 16:9 preview frame. When provided, only this region is exported.
export interface MapImageFrame {
  x: number;
  y: number;
  width: number;
  height: number;
}

// Layout metrics for the white info box, expressed in CSS pixels and scaled
// to the output canvas resolution when drawn.
const INFO_BOX = {
  padding: 14,
  paddingTop: 10,
  paddingBottom: 4,
  offset: 12,
  gap: 12,
  radius: 10,
  maxWidthRatio: 0.78,
  titleSize: 44,
  titleWeight: 700,
  detailsSize: 32,
} as const;

const INFO_BOX_FONT_FAMILY =
  '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

// Layout metrics for the north indicator box in the bottom-right corner.
const NORTH_BOX = {
  labelSize: 11,
  needleSize: 26,
} as const;

/**
 * Degrees (clockwise, matching CSS `rotate()`) that a north-pointing arrow
 * must turn so it aims at true north on screen for the map's current bearing.
 * Computed by projecting a point due north of the center rather than reading
 * `getBearing()`, so it stays correct if the projection convention changes.
 */
export function northArrowRotation(map: MapboxMap): number {
  const center = map.getCenter();
  const from = map.project(center);
  const to = map.project({ lng: center.lng, lat: center.lat + 0.001 });
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (dx === 0 && dy === 0) {
    return 0;
  }
  return (Math.atan2(dx, -dy) * 180) / Math.PI;
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function singleLineText(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

function truncateToWidth(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (maxWidth <= 0) {
    return "";
  }
  if (ctx.measureText(text).width <= maxWidth) {
    return text;
  }
  const ellipsis = "…";
  const ellipsisWidth = ctx.measureText(ellipsis).width;
  if (maxWidth < ellipsisWidth) {
    return "";
  }
  let truncated = text;
  while (truncated && ctx.measureText(`${truncated}${ellipsis}`).width > maxWidth) {
    truncated = truncated.slice(0, -1);
  }
  return truncated ? `${truncated}${ellipsis}` : ellipsis;
}

// Draws the white name/details box in the top-left corner, matching the HTML
// overlay shown in the preview modal.
function drawInfoBox(
  ctx: CanvasRenderingContext2D,
  width: number,
  scale: number,
  info: MapImageInfo,
  rotationDeg: number,
) {
  const offset = INFO_BOX.offset * scale;
  scale *= info.boxContentSize ?? 1;
  const padX = INFO_BOX.padding * scale;
  const padTop = INFO_BOX.paddingTop * scale;
  const padBottom = INFO_BOX.paddingBottom * scale;
  const textX = offset + padX;
  const maxBoxWidth = width * INFO_BOX.maxWidthRatio;
  const northWidth = NORTH_BOX.needleSize * scale;
  const northHeight = (NORTH_BOX.labelSize * 1.2 + 2 + NORTH_BOX.needleSize) * scale;
  const textMaxWidth = Math.max(0, maxBoxWidth - padX * 2 - northWidth - INFO_BOX.gap * scale);
  const titleText = singleLineText(info.title) || "Map";
  const detailsText = singleLineText(info.details ?? "");

  ctx.save();
  ctx.font = `${INFO_BOX.titleWeight} ${INFO_BOX.titleSize * scale}px ${INFO_BOX_FONT_FAMILY}`;
  const title = truncateToWidth(ctx, titleText, textMaxWidth);
  const titleWidth = ctx.measureText(title).width;

  let details = "";
  let detailsWidth = 0;
  if (detailsText) {
    ctx.font = `${INFO_BOX.detailsSize * scale}px ${INFO_BOX_FONT_FAMILY}`;
    const detailsMaxWidth = textMaxWidth - titleWidth - INFO_BOX.gap * scale;
    details = truncateToWidth(ctx, detailsText, detailsMaxWidth);
    detailsWidth = ctx.measureText(details).width;
  }

  const contentWidth = titleWidth + (details ? INFO_BOX.gap * scale + detailsWidth : 0);
  const boxWidth = Math.min(
    maxBoxWidth,
    contentWidth + INFO_BOX.gap * scale + northWidth + padX * 2,
  );
  const boxHeight = padTop + padBottom + INFO_BOX.titleSize * scale * 1.1;

  ctx.shadowColor = "rgba(0, 0, 0, 0.25)";
  ctx.shadowBlur = 8 * scale;
  ctx.shadowOffsetY = 2 * scale;
  roundRectPath(ctx, offset, offset, boxWidth, boxHeight, INFO_BOX.radius * scale);
  ctx.fillStyle = "rgba(255, 255, 255, 0.94)";
  ctx.fill();
  ctx.restore();

  const baselineY = offset + padTop + INFO_BOX.titleSize * scale * 0.8;
  ctx.font = `${INFO_BOX.titleWeight} ${INFO_BOX.titleSize * scale}px ${INFO_BOX_FONT_FAMILY}`;
  ctx.fillStyle = "#111827";
  ctx.fillText(title, textX, baselineY);

  if (details) {
    ctx.font = `${INFO_BOX.detailsSize * scale}px ${INFO_BOX_FONT_FAMILY}`;
    ctx.fillStyle = "#4b5563";
    ctx.fillText(details, textX + titleWidth + INFO_BOX.gap * scale, baselineY);
  }
  drawNorthBox(
    ctx,
    offset + boxWidth - padX - northWidth,
    offset + padTop + (boxHeight - padTop - padBottom - northHeight) / 2,
    scale,
    rotationDeg,
  );
}

// Draws the north indicator in the bottom-right corner, matching the HTML
// overlay shown in the preview modal. The needle rotates so it points at true
// north for the map's current bearing; the "N" label stays upright.
function drawNorthBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  rotationDeg: number,
) {
  const size = NORTH_BOX.needleSize * scale;
  const labelHeight = NORTH_BOX.labelSize * 1.2 * scale;

  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#111827";
  ctx.font = `${INFO_BOX.titleWeight} ${NORTH_BOX.labelSize * scale}px ${INFO_BOX_FONT_FAMILY}`;
  ctx.fillText("N", x + size / 2, y + labelHeight / 2);

  const needle = NORTH_BOX.needleSize * scale;
  const cx = x + size / 2;
  const cy = y + labelHeight + 2 * scale + size / 2;
  ctx.translate(cx, cy);
  ctx.rotate((rotationDeg * Math.PI) / 180);
  const half = needle / 2;
  const head = needle * 0.45;
  const tail = needle * 0.15;
  ctx.beginPath();
  ctx.moveTo(0, -half);
  ctx.lineTo(head * 0.35, -half + head);
  ctx.lineTo(0, -half + head * 0.55);
  ctx.lineTo(-head * 0.35, -half + head);
  ctx.closePath();
  ctx.fillStyle = "#111827";
  ctx.fill();
  ctx.strokeStyle = "#111827";
  ctx.lineWidth = Math.max(1.5 * scale, 1);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(0, -half + head * 0.55);
  ctx.lineTo(0, half - tail);
  ctx.stroke();
  ctx.restore();
}

/**
 * Captures the map's WebGL canvas and composites the white info box on top,
 * returning a PNG blob. The capture happens inside an `idle` callback so glyph
 * and tile loads for recently added layers finish first, and the drawing
 * buffer is still valid (mapbox-gl does not preserve it).
 */
export function captureMapImage(
  map: MapboxMap,
  info: MapImageInfo,
  frame?: MapImageFrame,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    // "idle" only fires once pending tiles, sprites, and glyphs for the current
    // view have loaded, so labels added just before export are not dropped.
    const timeout = setTimeout(() => {
      map.off("idle", capture);
      reject(new Error("Timed out capturing map image"));
    }, 10_000);
    const capture = () => {
      clearTimeout(timeout);
      map.off("idle", capture);
      try {
        const source = map.getCanvas();
        const container = map.getContainer();
        const cssWidth = container.clientWidth || source.width;
        const cssHeight = container.clientHeight || source.height;
        // Canvas pixels per CSS pixel; the frame rect is measured in CSS
        // pixels so it scales into drawing-buffer pixels by the same factor.
        const scale = source.width / cssWidth;
        const scaleY = source.height / cssHeight;
        let sx = 0;
        let sy = 0;
        let sw = source.width;
        let sh = source.height;
        if (frame) {
          sx = Math.max(0, Math.round(frame.x * scale));
          sy = Math.max(0, Math.round(frame.y * scaleY));
          sw = Math.min(source.width - sx, Math.round(frame.width * scale));
          sh = Math.min(source.height - sy, Math.round(frame.height * scaleY));
          if (sw <= 0 || sh <= 0) {
            throw new Error("Export frame is outside the map");
          }
        }
        const out = document.createElement("canvas");
        out.width = sw;
        out.height = sh;
        const ctx = out.getContext("2d");
        if (!ctx) {
          throw new Error("Unable to create image canvas");
        }
        ctx.drawImage(source, sx, sy, sw, sh, 0, 0, sw, sh);
        drawInfoBox(ctx, out.width, scale, info, northArrowRotation(map));
        out.toBlob((blob) => {
          if (blob) {
            resolve(blob);
          } else {
            reject(new Error("Failed to encode map image"));
          }
        }, "image/png");
      } catch (error) {
        reject(error instanceof Error ? error : new Error("Failed to capture map image"));
      }
    };

    map.once("idle", capture);
    map.triggerRepaint();
  });
}

export function mapImageFilename(title: string, extension = "png"): string {
  const base = title.trim().replace(/[^\w.-]+/g, "_") || "map";
  return `${base}.${extension}`;
}

export function downloadImageBlob(blob: Blob, filename: string): void {
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = filename;
  anchor.style.display = "none";
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(objectUrl), 0);
}

/** Shares the image as a file when the platform supports it, else falls back
 * to downloading it. */
export async function shareImageBlob(blob: Blob, filename: string, title: string): Promise<void> {
  // Only file sharing is meaningful for a generated blob; blob: URLs cannot be
  // handed to other apps, so unsupported platforms get a download instead.
  const file = new File([blob], filename, { type: blob.type });
  if (typeof navigator.canShare === "function" && navigator.canShare({ files: [file] })) {
    await navigator.share({ files: [file], title });
    return;
  }
  downloadImageBlob(blob, filename);
}
