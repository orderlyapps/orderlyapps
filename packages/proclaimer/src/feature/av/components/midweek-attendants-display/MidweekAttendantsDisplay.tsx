import type { AvAssignmentID } from "../../schemas/av-assignment.ts";
import { MidweekAvSection } from "../midweek-assignments-display/MidweekAssignmentsDisplay.tsx";

const ATTENDANT_IDS: AvAssignmentID[] = ["entrance_midweek", "auditorium_midweek"];

export function MidweekAttendantsDisplay({ week_id }: { week_id: string }) {
  return <MidweekAvSection week_id={week_id} title="Attendants" assignment_ids={ATTENDANT_IDS} />;
}
