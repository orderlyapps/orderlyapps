import type { MeetingProgram } from "../../schedule/midweek-schedule/types.ts";
import type { Publisher } from "@amodeo/proclaimer/feature/publisher";
import {
  buildChairmanScheduleDocument,
  type NextWeekSchoolPublishersGroup,
} from "./chairmanSchedule.ts";
import { toOutlineProgram } from "./outlineProgram.ts";

export function buildOutlineDocument(
  week_id: string,
  program: MeetingProgram,
  publishers: Publisher[],
  next_week_school_groups: NextWeekSchoolPublishersGroup[],
) {
  return buildChairmanScheduleDocument(toOutlineProgram(week_id, program, publishers), {
    nextWeekSchoolGroups: next_week_school_groups,
  });
}

export async function createOutlineBlob(
  document: ReturnType<typeof buildOutlineDocument>,
  file_format: "pdf" | "docx",
) {
  if (file_format === "docx") {
    const { chairmanScheduleDocxBlob } = await import("./chairmanScheduleDocx.ts");
    return chairmanScheduleDocxBlob(document);
  }
  const { renderChairmanSchedulePdf } = await import("./chairmanSchedulePdf.ts");
  const bytes = await renderChairmanSchedulePdf(document);
  return new Blob([new Uint8Array(bytes).buffer], { type: "application/pdf" });
}
