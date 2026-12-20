import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, rgb, type PDFFont, type PDFPage, type RGB } from "pdf-lib";

import { PDF_FONT_SOURCES, type PdfFontSource } from "./pdfFonts.ts";

export const PDF_BLACK = rgb(0, 0, 0);
export const PDF_GREY = rgb(0.45, 0.45, 0.45);

export interface EmbeddedSubsetFont {
  regular: PDFFont;
  bold: PDFFont;
  regularCharacters: ReadonlySet<number>;
  boldCharacters: ReadonlySet<number>;
}

interface TextRun {
  text: string;
  font: PDFFont;
}

export type PdfFontLoader = (url: string) => Promise<Uint8Array>;

function coversCodePoint(source: PdfFontSource, codePoint: number): boolean {
  return source.unicodeRanges.some(([start, end]) => codePoint >= start && codePoint <= end);
}

function requiredFontSources(value: string): PdfFontSource[] {
  const selected = new Set<PdfFontSource>([PDF_FONT_SOURCES[0]]);
  for (const char of value.normalize("NFC")) {
    const codePoint = char.codePointAt(0) ?? 0;
    if ([...selected].some((source) => coversCodePoint(source, codePoint))) {
      continue;
    }
    const source = PDF_FONT_SOURCES.find((candidate) => coversCodePoint(candidate, codePoint));
    if (source) {
      selected.add(source);
    }
  }
  return PDF_FONT_SOURCES.filter((source) => selected.has(source));
}

const fontBytesCache = new Map<string, Promise<Uint8Array>>();

async function fetchFontBytes(url: string): Promise<Uint8Array> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to load PDF font (${response.status})`);
  }
  return new Uint8Array(await response.arrayBuffer());
}

function loadFontBytes(url: string, loader?: PdfFontLoader): Promise<Uint8Array> {
  if (loader) {
    return loader(url);
  }
  let bytes = fontBytesCache.get(url);
  if (!bytes) {
    bytes = fetchFontBytes(url).catch((error: unknown) => {
      fontBytesCache.delete(url);
      throw error;
    });
    fontBytesCache.set(url, bytes);
  }
  return bytes;
}

export async function embedPdfFonts(
  pdf: PDFDocument,
  text: string,
  loader?: PdfFontLoader,
): Promise<EmbeddedSubsetFont[]> {
  pdf.registerFontkit(fontkit);
  const fonts: EmbeddedSubsetFont[] = [];
  for (const source of requiredFontSources(text)) {
    const [regularBytes, boldBytes] = await Promise.all([
      loadFontBytes(source.regularUrl, loader),
      loadFontBytes(source.boldUrl, loader),
    ]);
    const [regular, bold] = await Promise.all([
      pdf.embedFont(regularBytes, { subset: true }),
      pdf.embedFont(boldBytes, { subset: true }),
    ]);
    fonts.push({
      regular,
      bold,
      regularCharacters: new Set(regular.getCharacterSet()),
      boldCharacters: new Set(bold.getCharacterSet()),
    });
  }
  return fonts;
}

function selectFont(codePoint: number, fonts: EmbeddedSubsetFont[], bold: boolean): PDFFont | null {
  const preferred = bold ? "bold" : "regular";
  for (const candidate of fonts) {
    const characters =
      preferred === "bold" ? candidate.boldCharacters : candidate.regularCharacters;
    if (characters.has(codePoint)) {
      return candidate[preferred];
    }
  }
  if (bold) {
    return selectFont(codePoint, fonts, false);
  }
  return null;
}

function splitTextRuns(value: string, fonts: EmbeddedSubsetFont[], bold: boolean): TextRun[] {
  const runs: TextRun[] = [];
  const fallback = fonts[0].regular;
  for (const char of value.normalize("NFC")) {
    const codePoint = char.codePointAt(0) ?? 0;
    let text = char;
    let font = selectFont(codePoint, fonts, bold);
    if (!font) {
      text = "?";
      font = selectFont("?".codePointAt(0) ?? 63, fonts, bold) ?? fallback;
    }
    const last = runs[runs.length - 1];
    if (last?.font === font) {
      last.text += text;
    } else {
      runs.push({ text, font });
    }
  }
  return runs;
}

export function textWidth(
  value: string,
  size: number,
  bold: boolean,
  fonts: EmbeddedSubsetFont[],
): number {
  return splitTextRuns(value, fonts, bold).reduce(
    (width, run) => width + run.font.widthOfTextAtSize(run.text, size),
    0,
  );
}

export function truncatePdfText(
  value: string,
  maxWidth: number,
  fontSize: number,
  bold: boolean,
  fonts: EmbeddedSubsetFont[],
): string {
  if (textWidth(value, fontSize, bold, fonts) <= maxWidth) {
    return value;
  }
  const ellipsis = "...";
  let end = value.length;
  while (
    end > 0 &&
    textWidth(`${value.slice(0, end)}${ellipsis}`, fontSize, bold, fonts) > maxWidth
  ) {
    end -= 1;
  }
  return `${value.slice(0, end)}${ellipsis}`;
}

export function drawPdfText(
  page: PDFPage,
  x: number,
  y: number,
  value: string,
  fonts: EmbeddedSubsetFont[],
  options: { size?: number; bold?: boolean; align?: "left" | "right" | "center"; color?: RGB } = {},
): void {
  const size = options.size ?? 11;
  const bold = options.bold ?? false;
  const color = options.color ?? PDF_BLACK;
  let tx = x;
  if (options.align === "right") {
    tx = x - textWidth(value, size, bold, fonts);
  } else if (options.align === "center") {
    tx = x - textWidth(value, size, bold, fonts) / 2;
  }
  for (const run of splitTextRuns(value, fonts, bold)) {
    page.drawText(run.text, { x: tx, y, size, font: run.font, color });
    tx += run.font.widthOfTextAtSize(run.text, size);
  }
}

export function drawPdfLine(
  page: PDFPage,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  width = 1,
): void {
  page.drawLine({
    start: { x: x1, y: y1 },
    end: { x: x2, y: y2 },
    thickness: width,
    color: PDF_BLACK,
  });
}

/**
 * Triggers a browser download of rendered PDF bytes. No-ops outside the
 * browser (tests, SSR) and returns without throwing.
 */
export function downloadPdfBytes(bytes: Uint8Array, filename: string): void {
  if (typeof document === "undefined" || typeof URL === "undefined") {
    return;
  }
  const blobBytes = new Uint8Array(bytes);
  const blob = new Blob([blobBytes.buffer], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = "none";
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  // Firefox aborts the download when the object URL is revoked in the same
  // task-queue turn as the click, so keep it alive briefly.
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}
