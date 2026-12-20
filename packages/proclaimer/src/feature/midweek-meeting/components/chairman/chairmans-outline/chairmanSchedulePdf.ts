import { PDFDocument, rgb, type RGB } from "pdf-lib";

import { shareFileBlob } from "./shareFile.ts";
import {
  downloadPdfBytes,
  drawPdfText,
  embedPdfFonts,
  PDF_GREY,
  textWidth,
  truncatePdfText,
  type EmbeddedSubsetFont,
  type PdfFontLoader,
} from "./pdfText.ts";
import type { ChairmanScheduleDocument, ChairmanScheduleRow } from "./chairmanSchedule.ts";
import { chairmanScheduleFilename } from "./chairmanSchedule.ts";
import type { MeetingSectionColor } from "./outlineProgram.ts";

const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const MARGIN = 40;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;

const TITLE_SIZE = 16;
const WEEK_SIZE = 12;
const HEADING_SIZE = 11;
const ROW_SIZE = 11;
const DETAIL_SIZE = 9;
const ROW_HEIGHT = 32;
const COMPACT_ROW_HEIGHT = 14;
const DETAIL_LINE_HEIGHT = 11;
const DETAIL_WIDTH = CONTENT_WIDTH * 0.62;
/** Baseline offset of the first detail line below the assignment title. */
const DETAIL_OFFSET = 14;

const HEADING_COLORS: Record<MeetingSectionColor, RGB> = {
  medium: rgb(0x6b / 255, 0x72 / 255, 0x80 / 255), // #6b7280
  jw_slate: rgb(0x2a / 255, 0x6b / 255, 0x77 / 255), // #2a6b77
  jw_brown: rgb(0x9b / 255, 0x6d / 255, 0x17 / 255), // #9b6d17
  jw_red: rgb(0x94 / 255, 0x29 / 255, 0x26 / 255), // #942926
};
const HEADER_LINE = rgb(0x33 / 255, 0x33 / 255, 0x33 / 255); // #333
const EMPHASIS_INK = rgb(0xb9 / 255, 0x1c / 255, 0x1c / 255); // bold red
const EMPHASIS_TEXT = rgb(1, 1, 1); // white text on the red banner

const PARTICIPANT_COL_WIDTH = CONTENT_WIDTH * 0.35;
const TITLE_COL_WIDTH = CONTENT_WIDTH - PARTICIPANT_COL_WIDTH - 8;

function documentText(document: ChairmanScheduleDocument): string {
  return [
    document.title,
    document.weekLabel,
    ...document.sections.flatMap((section) => [
      section.heading ?? "",
      ...section.rows.flatMap((row) => [
        row.title,
        row.startTime ?? "",
        row.detail ?? "",
        row.participant ?? "",
        row.assistant ?? "",
        row.assistantLabel ?? "",
      ]),
    ]),
  ].join("\n");
}

function wrapDetailLines(value: string, maxWidth: number, fonts: EmbeddedSubsetFont[]): string[] {
  const lines: string[] = [];
  let current = "";
  for (const word of value.split(/\s+/).filter(Boolean)) {
    const candidate = current ? `${current} ${word}` : word;
    if (!current || textWidth(candidate, DETAIL_SIZE, false, fonts) <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) {
    lines.push(current);
  }
  return lines;
}

function rowHeight(row: ChairmanScheduleRow, detailLineCount: number): number {
  const base = row.compact ? COMPACT_ROW_HEIGHT : ROW_HEIGHT;
  return base + detailLineCount * DETAIL_LINE_HEIGHT;
}

export interface RenderChairmanSchedulePdfOptions {
  fontLoader?: PdfFontLoader;
}

export async function renderChairmanSchedulePdf(
  document: ChairmanScheduleDocument,
  options: RenderChairmanSchedulePdfOptions = {},
): Promise<Uint8Array> {
  const title = `${document.title} ${document.weekLabel}`;
  const pdf = await PDFDocument.create();
  const fonts = await embedPdfFonts(pdf, documentText(document), options.fontLoader);
  pdf.setTitle(title);
  pdf.setCreator("Proclaimer");

  let page = pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  let y = PAGE_HEIGHT - MARGIN;
  const ensureSpace = (needed: number) => {
    if (y - needed < MARGIN) {
      page = pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
      y = PAGE_HEIGHT - MARGIN;
    }
  };

  drawPdfText(page, MARGIN, y, document.title, fonts, { size: TITLE_SIZE, bold: true });
  y -= WEEK_SIZE + 6;
  drawPdfText(page, MARGIN, y, document.weekLabel, fonts, {
    size: WEEK_SIZE,
    bold: true,
    color: HEADER_LINE,
  });
  y -= 8;
  page.drawLine({
    start: { x: MARGIN, y },
    end: { x: PAGE_WIDTH - MARGIN, y },
    thickness: 1,
    color: HEADER_LINE,
  });
  y -= 14;

  const TIME_COL_WIDTH = 30;
  const drawRow = (row: ChairmanScheduleRow) => {
    const detailLines = row.detail ? wrapDetailLines(row.detail, DETAIL_WIDTH, fonts) : [];
    ensureSpace(rowHeight(row, detailLines.length));
    if (row.emphasis) {
      page.drawRectangle({
        x: MARGIN,
        y: y - 3,
        width: CONTENT_WIDTH,
        height: ROW_SIZE + 5,
        color: EMPHASIS_INK,
      });
    }
    if (row.startTime) {
      drawPdfText(page, MARGIN, y, row.startTime, fonts, {
        size: DETAIL_SIZE,
        color: PDF_GREY,
      });
    }
    drawPdfText(
      page,
      MARGIN + TIME_COL_WIDTH,
      y,
      truncatePdfText(
        row.title,
        TITLE_COL_WIDTH - TIME_COL_WIDTH,
        ROW_SIZE,
        row.emphasis === true,
        fonts,
      ),
      fonts,
      {
        size: ROW_SIZE,
        bold: row.emphasis === true,
        color: row.emphasis ? EMPHASIS_TEXT : undefined,
      },
    );
    if (row.participant) {
      drawPdfText(
        page,
        MARGIN + CONTENT_WIDTH,
        y,
        truncatePdfText(
          row.participant,
          PARTICIPANT_COL_WIDTH,
          ROW_SIZE,
          row.emphasis === true,
          fonts,
        ),
        fonts,
        {
          size: ROW_SIZE,
          bold: row.emphasis === true,
          color: row.emphasis ? EMPHASIS_TEXT : undefined,
          align: "right",
        },
      );
    }
    // Assistants and readers sit to the left of the participant in smaller
    // text; the baseline matches so the bottoms of both texts align.
    if (row.assistant) {
      drawPdfText(
        page,
        MARGIN + CONTENT_WIDTH - PARTICIPANT_COL_WIDTH - 2,
        y,
        truncatePdfText(
          `${row.assistantLabel ?? "Assistant"}: ${row.assistant}`,
          CONTENT_WIDTH * 0.26,
          DETAIL_SIZE,
          false,
          fonts,
        ),
        fonts,
        { size: DETAIL_SIZE, color: PDF_GREY, align: "right" },
      );
    }
    for (const [index, line] of detailLines.entries()) {
      drawPdfText(
        page,
        MARGIN + TIME_COL_WIDTH,
        y - DETAIL_OFFSET - index * DETAIL_LINE_HEIGHT,
        line,
        fonts,
        { size: DETAIL_SIZE, color: PDF_GREY },
      );
    }
    y -= rowHeight(row, detailLines.length);
  };

  for (const section of document.sections) {
    if (section.heading) {
      ensureSpace(HEADING_SIZE + ROW_HEIGHT + 8);
      y -= 6;
      drawPdfText(page, MARGIN, y, section.heading, fonts, {
        size: HEADING_SIZE,
        bold: true,
        color: HEADING_COLORS[section.color],
      });
      y -= HEADING_SIZE + 4;
    }
    for (const row of section.rows) {
      drawRow(row);
    }
    y -= 4;
  }

  return pdf.save({ useObjectStreams: false });
}

/**
 * Shares the schedule as a .pdf file when the platform supports it, else
 * falls back to a browser download.
 */
export async function shareChairmanSchedulePdf(
  document: ChairmanScheduleDocument,
  options: RenderChairmanSchedulePdfOptions = {},
): Promise<void> {
  const bytes = await renderChairmanSchedulePdf(document, options);
  const blob = new Blob([new Uint8Array(bytes).buffer], { type: "application/pdf" });
  await shareFileBlob(blob, chairmanScheduleFilename(document, "pdf"), document.title);
}

export async function downloadChairmanSchedulePdf(
  document: ChairmanScheduleDocument,
  options: RenderChairmanSchedulePdfOptions = {},
): Promise<Uint8Array> {
  const bytes = await renderChairmanSchedulePdf(document, options);
  downloadPdfBytes(bytes, chairmanScheduleFilename(document, "pdf"));
  return bytes;
}
