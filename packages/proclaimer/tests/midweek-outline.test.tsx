import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { inflateRawSync } from "node:zlib";
import { expect, test } from "vite-plus/test";
import { PDFDocument } from "pdf-lib";
import {
  buildOutlineDocument,
  createOutlineBlob,
} from "../src/feature/midweek-meeting/components/chairman/chairmans-outline/outlineDocument.tsx";
import { renderChairmanSchedulePdf } from "../src/feature/midweek-meeting/components/chairman/chairmans-outline/chairmanSchedulePdf.ts";
import {
  nextWeekSchoolGroups,
  outlineWeekLabel,
  toOutlineProgram,
} from "../src/feature/midweek-meeting/components/chairman/chairmans-outline/outlineProgram.ts";
import type { MeetingProgram } from "../src/feature/midweek-meeting/components/schedule/midweek-schedule/types.ts";
import type { Publisher } from "../src/feature/publisher/schemas/publisher.ts";
import type { MidweekMeetingAssignment } from "../src/feature/midweek-meeting/schemas/midweek-meeting-assignment.ts";

const program: MeetingProgram = {
  has_meeting_data: true,
  sections: [
    {
      id: "opening",
      color: "medium",
      blocks: [
        {
          items: [
            { id: "song_first", kind: "song", title: "Song 1" },
            {
              id: "prayer_1",
              kind: "role",
              title: "Opening Prayer",
              assignee: "Smith, John",
              assignee_publisher_id: "john",
            },
            {
              id: "chairman_1",
              kind: "role",
              title: "Chairman",
              assignee: "Smith, John",
              assignee_publisher_id: "john",
            },
          ],
        },
      ],
    },
    {
      id: "treasures",
      title: "Treasures From God's Word",
      color: "jw_slate",
      blocks: [
        {
          items: [
            { id: "treasures", kind: "part", title: "Treasures", part_number: 1 },
            { id: "gems", kind: "part", title: "Spiritual Gems", part_number: 2 },
            { id: "school_1_bible_reading", kind: "part", title: "Bible Reading", part_number: 3 },
          ],
        },
      ],
    },
    {
      id: "ministry",
      title: "Apply Yourself to the Field Ministry",
      color: "jw_brown",
      blocks: [
        {
          items: [
            {
              id: "school_1_apply_1",
              kind: "part",
              part_number: 4,
              title: "Starting a Conversation",
              minutes: 3,
              assignee: "Smith, John",
              assignee_publisher_id: "john",
              assistant: "Jones, Paul",
              assistant_publisher_id: "paul",
              assistant_label: "Assistant",
              subtitle: "Informal witnessing",
            },
          ],
        },
      ],
    },
    {
      id: "school_2",
      title: "Second School",
      color: "jw_brown",
      blocks: [
        {
          items: [
            {
              id: "chairman_2",
              kind: "role",
              title: "Counselor",
              assignee: "Jones, Paul",
              assignee_publisher_id: "paul",
            },
            { id: "school_2_apply_1", kind: "part", title: "Duplicate auxiliary part" },
          ],
        },
      ],
    },
    {
      id: "living",
      title: "Living as Christians",
      color: "jw_red",
      blocks: [
        {
          items: [
            { id: "song_middle", kind: "song", title: "Song 2" },
            { id: "living_1", kind: "part", title: "Living Part", minutes: 15, part_number: 5 },
            {
              id: "cbs_conductor",
              kind: "part",
              title: "Congregation Bible Study",
              assistant: "Reader Name",
              assistant_label: "Reader",
            },
            { id: "song_conclude", kind: "song", title: "Song 3" },
            { id: "prayer_2", kind: "role", title: "Closing Prayer" },
          ],
        },
      ],
    },
  ],
};
const publishers = [
  { id: "john", first_name: "John", last_name: "Smith", display_name: "Johnny" },
  { id: "paul", first_name: "Paul", last_name: "Jones", display_name: null },
] as Publisher[];
const groups = [
  { school: 1, names: ["Next Student"] },
  { school: 2, names: ["Other Student"] },
];
const outline = buildOutlineDocument("2026-12-21", program, publishers, groups);

const require = createRequire(import.meta.url);
const fontLoader = async (url: string) =>
  new Uint8Array(
    await readFile(require.resolve(`@fontsource/noto-sans/files/${url.split("/").at(-1)}`)),
  );

function docxXml(bytes: Buffer, name: string): string {
  for (let offset = 0; offset < bytes.length - 46; offset++) {
    if (bytes.readUInt32LE(offset) !== 0x02014b50) continue;
    const name_length = bytes.readUInt16LE(offset + 28);
    if (bytes.subarray(offset + 46, offset + 46 + name_length).toString() !== name) continue;
    const size = bytes.readUInt32LE(offset + 20);
    const local_offset = bytes.readUInt32LE(offset + 42);
    const start =
      local_offset +
      30 +
      bytes.readUInt16LE(local_offset + 26) +
      bytes.readUInt16LE(local_offset + 28);
    const data = bytes.subarray(start, start + size);
    return (bytes.readUInt16LE(offset + 10) === 8 ? inflateRawSync(data) : data).toString();
  }
  throw new Error(`Missing DOCX entry: ${name}`);
}

test("outline matches orderly's timing, comments, school reminder and next-week rows", () => {
  expect(outline.title).toBe("Midweek Meeting");
  expect(outline.weekLabel).toBe("December 21 – 27");
  const rows = outline.sections.flatMap((section) => section.rows);
  expect(rows.find((row) => row.title === "Introductory Comments (1 min)")).toMatchObject({
    participant: "Johnny Smith",
    startTime: "7:05",
  });
  expect(rows.find((row) => row.title === "1. Treasures")).toMatchObject({ startTime: "7:06" });
  expect(rows.find((row) => row.title === "Dismiss students to the second school")).toMatchObject({
    participant: "Counselor: Paul Jones",
    emphasis: true,
  });
  expect(rows.find((row) => row.title.startsWith("4."))).toMatchObject({
    title: "4. Starting a Conversation (3 min)",
    detail: "Informal witnessing",
    participant: "Johnny Smith",
    assistant: "Paul Jones",
    startTime: undefined,
  });
  expect(rows.find((row) => row.title === "5. Living Part (15 min)")?.startTime).toBe("7:52");
  expect(rows.find((row) => row.title === "Concluding Comments (3 min)")?.startTime).toBe("8:37");
  expect(rows.find((row) => row.title === "School assignments next week")?.detail).toBe(
    "Next Student",
  );
  expect(rows.find((row) => row.title === "Second school next week")?.detail).toBe("Other Student");
  expect(
    rows.some(
      (row) =>
        row.title === "Duplicate auxiliary part" ||
        row.title === "Chairman" ||
        row.title === "Notes",
    ),
  ).toBe(false);
});

test("student groups match orderly: assignment order, first names, deduplication, no assistants", () => {
  const assignments = [
    { assignment_id: "school_2_apply_1", participant_id: "paul" },
    { assignment_id: "school_1_apply_2", participant_id: "john" },
    { assignment_id: "school_1_bible_reading", participant_id: "john" },
    { assignment_id: "school_1_assistant_1", participant_id: "paul" },
    { assignment_id: "chairman_2", participant_id: "john" },
  ] as MidweekMeetingAssignment[];
  expect(nextWeekSchoolGroups(assignments, publishers)).toEqual([
    { school: 1, names: ["Johnny Smith"] },
    { school: 2, names: ["Paul Jones"] },
  ]);
});

test("week labels match orderly across month and year boundaries", () => {
  expect(outlineWeekLabel("2026-12-28")).toBe("December 28 – January 3");
});

test("PDF uses orderly's page dimensions, fonts and metadata", async () => {
  const bytes = await renderChairmanSchedulePdf(outline, { fontLoader });
  const pdf = await PDFDocument.load(bytes);
  expect(pdf.getTitle()).toBe("Midweek Meeting December 21 – 27");
  expect(pdf.getCreator()).toBe("Proclaimer");
  expect(pdf.getPages()[0]?.getSize()).toEqual({ width: 595.28, height: 841.89 });
  expect(Buffer.from(bytes).toString("latin1")).toContain("/ToUnicode");
});

test("DOCX uses orderly's margins, colors, timing tabs and dismissal banner", async () => {
  const blob = await createOutlineBlob(outline, "docx");
  const xml = docxXml(Buffer.from(await blob.arrayBuffer()), "word/document.xml");
  expect(xml).toContain('w:top="1.5cm"');
  expect(xml).toContain('w:left="1.5cm"');
  expect(xml).toContain('w:fill="B91C1C"');
  expect(xml).toContain('w:val="2A6B77"');
  expect(xml).toContain('w:val="right"');
  expect(xml).toContain("7:06");
  expect(xml).toContain("School assignments next week");
  expect(xml).not.toContain("Duplicate auxiliary part");
});

test("circuit visit retains the talk and concluding comments but no CBS", () => {
  const visit_program = {
    ...program,
    sections: program.sections.map((section) =>
      section.id !== "living"
        ? section
        : {
            ...section,
            blocks: [
              {
                items: [
                  {
                    id: "circuit_visit_theme",
                    kind: "part" as const,
                    title: "Visiting Talk",
                    assignee: "Jones, Paul",
                  },
                ],
              },
            ],
          },
    ),
  };
  const result = buildOutlineDocument("2026-12-21", visit_program, publishers, []);
  expect(result.sections.at(-1)?.rows).toEqual([
    expect.objectContaining({
      title: "Visiting Talk",
      participant: "Paul Jones",
      startTime: "7:52",
    }),
    expect.objectContaining({ title: "Concluding Comments (3 min)", startTime: "8:22" }),
  ]);
  expect(
    toOutlineProgram("2026-12-21", program, publishers).sections[0]?.blocks[0]?.items[2]?.assignee,
  ).toBe("Johnny Smith");
});
