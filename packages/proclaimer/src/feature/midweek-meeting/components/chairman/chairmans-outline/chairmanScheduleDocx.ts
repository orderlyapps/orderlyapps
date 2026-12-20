import {
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  sectionPageSizeDefaults,
  ShadingType,
  TabStopType,
  TextRun,
  universalMeasureToTwips,
} from "docx";

import { downloadBlob, shareFileBlob } from "./shareFile.ts";
import type { ChairmanScheduleDocument, ChairmanScheduleRow } from "./chairmanSchedule.ts";
import { chairmanScheduleFilename } from "./chairmanSchedule.ts";
import type { MeetingSectionColor } from "./outlineProgram.ts";

const HEADING_COLORS: Record<MeetingSectionColor, string> = {
  medium: "6B7280",
  jw_slate: "2A6B77",
  jw_brown: "9B6D17",
  jw_red: "942926",
};
const GREY = "808080";
const EMPHASIS_COLOR = "B91C1C";
const EMPHASIS_TEXT = "FFFFFF";

// Top and side margins are 1.5cm; the bottom margin stays at the 1" default.
const PAGE_MARGIN = "1.5cm" as const;
const SIDE_MARGIN_TWIPS = Math.round(universalMeasureToTwips(PAGE_MARGIN));
// docx defaults to A4; content width is the page width minus the side margins.
const CONTENT_WIDTH_TWIPS = sectionPageSizeDefaults.WIDTH - SIDE_MARGIN_TWIPS * 2;
// Assistants/readers right-align just left of the participant's name.
const ASSISTANT_TAB_OFFSET_TWIPS = 2000;

function rowParagraphs(row: ChairmanScheduleRow): Paragraph[] {
  // With no participant the assistant/reader takes the right margin itself.
  const assistantTab =
    row.assistant && row.participant ? CONTENT_WIDTH_TWIPS - ASSISTANT_TAB_OFFSET_TWIPS : undefined;
  const paragraphs = [
    new Paragraph({
      shading: row.emphasis ? { type: ShadingType.CLEAR, fill: EMPHASIS_COLOR } : undefined,
      spacing: { after: row.compact ? 60 : row.detail ? 40 : 320 },
      tabStops: [
        { type: TabStopType.LEFT, position: 450 },
        ...(assistantTab !== undefined
          ? [{ type: TabStopType.RIGHT, position: assistantTab } as const]
          : []),
        { type: TabStopType.RIGHT, position: CONTENT_WIDTH_TWIPS },
      ],
      children: [
        new TextRun({
          text: row.startTime ? `${row.startTime}\t` : "\t",
          size: 18,
          color: GREY,
        }),
        new TextRun({
          text: row.title,
          bold: row.emphasis === true,
          color: row.emphasis ? EMPHASIS_TEXT : undefined,
        }),
        ...(row.assistant
          ? [
              new TextRun("\t"),
              new TextRun({
                text: `${row.assistantLabel ?? "Assistant"}: ${row.assistant}`,
                size: 18,
                color: GREY,
              }),
            ]
          : []),
        ...(row.participant
          ? [
              new TextRun({
                text: `\t${row.participant}`,
                bold: row.emphasis === true,
                color: row.emphasis ? EMPHASIS_TEXT : undefined,
              }),
            ]
          : []),
      ],
    }),
  ];
  if (row.detail) {
    paragraphs.push(
      new Paragraph({
        indent: { left: 450, right: 3600 },
        spacing: { after: 320 },
        children: [new TextRun({ text: row.detail, size: 18, color: GREY })],
      }),
    );
  }
  return paragraphs;
}

export function buildChairmanScheduleDocx(document: ChairmanScheduleDocument): Document {
  return new Document({
    title: `${document.title} ${document.weekLabel}`,
    creator: "Proclaimer",
    sections: [
      {
        properties: {
          page: {
            margin: { top: PAGE_MARGIN, right: PAGE_MARGIN, left: PAGE_MARGIN },
          },
        },
        children: [
          new Paragraph({
            heading: HeadingLevel.TITLE,
            children: [new TextRun({ text: document.title, bold: true })],
          }),
          new Paragraph({
            border: { bottom: { style: BorderStyle.SINGLE, size: 8, color: "333333" } },
            spacing: { after: 240 },
            children: [new TextRun({ text: document.weekLabel, bold: true, size: 28 })],
          }),
          ...document.sections.flatMap((section) => [
            ...(section.heading
              ? [
                  new Paragraph({
                    spacing: { before: 240, after: 80 },
                    children: [
                      new TextRun({
                        text: section.heading,
                        bold: true,
                        color: HEADING_COLORS[section.color],
                      }),
                    ],
                  }),
                ]
              : []),
            ...section.rows.flatMap(rowParagraphs),
          ]),
        ],
      },
    ],
  });
}

export async function chairmanScheduleDocxBlob(document: ChairmanScheduleDocument): Promise<Blob> {
  return Packer.toBlob(buildChairmanScheduleDocx(document));
}

/**
 * Shares the document as a .docx file when the platform supports it, else
 * falls back to a browser download.
 */
export async function shareChairmanScheduleDocx(document: ChairmanScheduleDocument): Promise<void> {
  const blob = await chairmanScheduleDocxBlob(document);
  await shareFileBlob(blob, chairmanScheduleFilename(document, "docx"), document.title);
}

export async function downloadChairmanScheduleDocx(
  document: ChairmanScheduleDocument,
): Promise<void> {
  const blob = await chairmanScheduleDocxBlob(document);
  downloadBlob(blob, chairmanScheduleFilename(document, "docx"));
}
