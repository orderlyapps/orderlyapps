import type { MidweekMeetingAssignmentId } from "../schemas/midweek-meeting-assignment.ts";

/** The paired student/conductor slot for an assistant or reader row. */
export function partnerAssignmentIdFor(
  assignment_id: string,
): { assignment_id: MidweekMeetingAssignmentId; preposition: "with" | "for" } | undefined {
  const apply_match = /^(school_\d)_apply_(\d)$/.exec(assignment_id);
  if (apply_match) {
    return {
      assignment_id: `${apply_match[1]}_assistant_${apply_match[2]}` as MidweekMeetingAssignmentId,
      preposition: "with",
    };
  }
  const assistant_match = /^(school_\d)_assistant_(\d)$/.exec(assignment_id);
  if (assistant_match) {
    return {
      assignment_id:
        `${assistant_match[1]}_apply_${assistant_match[2]}` as MidweekMeetingAssignmentId,
      preposition: "for",
    };
  }
  if (assignment_id === "cbs_conductor") {
    return { assignment_id: "cbs_reader", preposition: "with" };
  }
  if (assignment_id === "cbs_reader") {
    return { assignment_id: "cbs_conductor", preposition: "for" };
  }
  return undefined;
}
