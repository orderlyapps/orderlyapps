import { IonItem, IonLabel, IonList, IonNote } from "@ionic/react";
import type { AvAssignment } from "@amodeo/proclaimer/feature/av";
import type { WeekendAssignment } from "../../../../../../../../../schemas/weekend-assignment.ts";
import type { SpeakerAssignment } from "@amodeo/proclaimer/feature/speaker";
import {
  buildWeekendHistoryRows,
  type WeekendAssignmentRow,
} from "../../../../../../../../../utils/build-weekend-history-rows.ts";
import type {
  MidweekStatAssignment,
  WeekendStatMeeting,
} from "../../../../../../../../../utils/weekend-assignments.ts";
import { MonthHeader } from "@amodeo/proclaimer/ui/components/display/month-header/MonthHeader";

interface WeekendAssignmentHistoryProps {
  publisher_id: string;
  week_id: string;
  meeting: WeekendStatMeeting;
  weekend_assignments: WeekendAssignment[];
  speaker_assignments: SpeakerAssignment[];
  av_assignments: AvAssignment[];
  midweek_assignments?: MidweekStatAssignment[];
}

const section_list_style = { marginTop: 4, marginBottom: 0 } as const;

function renderRow(row: WeekendAssignmentRow, index: number, row_count: number) {
  return (
    <IonItem
      key={`${row.week_id}-${row.label}-${index}`}
      lines={index === row_count - 1 ? "none" : "inset"}
    >
      <IonLabel color={row.is_current ? "primary" : row.is_future ? "medium" : undefined}>
        {row.label}
      </IonLabel>
      {!row.is_current && <IonNote slot="end">{row.weeks_away}w</IonNote>}
    </IonItem>
  );
}

export function WeekendAssignmentHistory({
  publisher_id,
  week_id,
  meeting,
  weekend_assignments,
  speaker_assignments,
  av_assignments,
  midweek_assignments,
}: WeekendAssignmentHistoryProps) {
  const { past, current, future } = buildWeekendHistoryRows({
    publisher_id,
    week_id,
    meeting,
    weekend_assignments,
    speaker_assignments,
    av_assignments,
    midweek_assignments,
  });

  if (past.length === 0 && current.length === 0 && future.length === 0) return null;

  return (
    <>
      {past.length > 0 && (
        <div>
          <MonthHeader label="Past" />
          <IonList inset style={section_list_style}>
            {past.map((row, index) => renderRow(row, index, past.length))}
          </IonList>
        </div>
      )}

      <div>
        <MonthHeader label="This Week" />
        <IonList inset style={section_list_style}>
          {current.length === 0 ? (
            <IonItem lines="none">
              <IonLabel color="medium">—</IonLabel>
            </IonItem>
          ) : (
            current.map((row, index) => renderRow(row, index, current.length))
          )}
        </IonList>
      </div>

      {future.length > 0 && (
        <div>
          <MonthHeader label="Future" />
          <IonList inset style={section_list_style}>
            {future.map((row, index) => renderRow(row, index, future.length))}
          </IonList>
        </div>
      )}
    </>
  );
}
