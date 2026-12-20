import { MeetingItemRow } from "../../../../midweek-meeting/components/schedule/midweek-schedule/components/meeting-item-row/MeetingItemRow.tsx";
import type { AvAssignmentGroup } from "../../../utils/types.ts";
import { usePermissions } from "@amodeo/proclaimer/feature/permission";

export function AvAssignmentCard({
  id,
  week_id,
  title,
  color,
  publisher,
  is_header,
  base_path,
  assignment_id,
  is_last,
}: AvAssignmentGroup & { is_last: boolean }) {
  const permissions = usePermissions();
  const can_edit = permissions.has_av_overseer;
  const microphone_number = id.match(/^microphone_(\d)_/)?.[1];

  return (
    <MeetingItemRow
      item={{
        id,
        kind: "role",
        title: microphone_number ? `Microphone ${microphone_number}` : title,
        assignee: publisher,
      }}
      color={color}
      is_last={is_last}
      href={
        can_edit && !is_header && assignment_id
          ? `${base_path}/${week_id}/assignment/${id}`
          : undefined
      }
    />
  );
}
