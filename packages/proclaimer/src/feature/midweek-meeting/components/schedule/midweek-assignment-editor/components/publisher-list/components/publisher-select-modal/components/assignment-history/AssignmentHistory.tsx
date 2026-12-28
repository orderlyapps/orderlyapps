import { IonItem, IonLabel, IonList, IonNote } from "@ionic/react";
import { differenceInWeeks, parseISO } from "date-fns";
import type { MidweekMeetingAssignment } from "../../../../../../../../../schemas/midweek-meeting-assignment.ts";
import type { Publisher } from "@amodeo/proclaimer/feature/publisher";
import { participationTypeMap } from "../../../../../midweek-publisher-selector/utils/participation-type-map.ts";
import { MonthHeader } from "@amodeo/proclaimer/ui/components/display/month-header/MonthHeader";

interface AssignmentHistoryProps {
  publisher_id: string;
  week_id: string;
  all_assignments: MidweekMeetingAssignment[];
  publishers: Publisher[];
}

interface AssignmentHistoryRow {
  week_id: string;
  assignment_id: string;
  label: string;
  weeks_away: number;
  is_future: boolean;
  is_current: boolean;
}

const section_list_style = { marginTop: 4, marginBottom: 0 } as const;

function getAssignmentTypeLabel(assignment_id: string): string {
  const type = participationTypeMap[assignment_id as keyof typeof participationTypeMap];
  if (!type) return assignment_id.replace(/_/g, " ");
  return type.replace(/_/g, " ");
}

function getPartnerAssignment(
  assignment_id: string,
): { assignment_id: string; preposition: "with" | "for" } | null {
  const apply_match = assignment_id.match(/^(school_\d)_apply_(\d)$/);
  if (apply_match) {
    return {
      assignment_id: `${apply_match[1]}_assistant_${apply_match[2]}`,
      preposition: "with",
    };
  }
  const assistant_match = assignment_id.match(/^(school_\d)_assistant_(\d)$/);
  if (assistant_match) {
    return {
      assignment_id: `${assistant_match[1]}_apply_${assistant_match[2]}`,
      preposition: "for",
    };
  }
  if (assignment_id === "cbs_conductor") {
    return { assignment_id: "cbs_reader", preposition: "with" };
  }
  if (assignment_id === "cbs_reader") {
    return { assignment_id: "cbs_conductor", preposition: "for" };
  }
  return null;
}

function renderRow(row: AssignmentHistoryRow, index: number, row_count: number) {
  return (
    <IonItem
      key={`${row.week_id}-${row.assignment_id}-${index}`}
      lines={index === row_count - 1 ? "none" : "inset"}
    >
      <IonLabel color={row.is_current ? "primary" : row.is_future ? "medium" : undefined}>
        {row.label}
      </IonLabel>
      {!row.is_current && <IonNote slot="end">{row.weeks_away}w</IonNote>}
    </IonItem>
  );
}

export function AssignmentHistory({
  publisher_id,
  week_id,
  all_assignments,
  publishers,
}: AssignmentHistoryProps) {
  const current_date = parseISO(week_id);

  const publisher_assignments = all_assignments.filter((a) => a.participant_id === publisher_id);

  const to_row = (a: MidweekMeetingAssignment): AssignmentHistoryRow => {
    const weeks_away = Math.abs(differenceInWeeks(parseISO(a.week_id), current_date));

    const partner_assignment = getPartnerAssignment(a.assignment_id);
    let partner_suffix = "";
    if (partner_assignment) {
      const partner_record = all_assignments.find(
        (x) => x.week_id === a.week_id && x.assignment_id === partner_assignment.assignment_id,
      );
      const partner_publisher = partner_record
        ? publishers.find((p) => p.id === partner_record.participant_id)
        : undefined;
      if (partner_publisher) {
        partner_suffix = ` ${partner_assignment.preposition} ${partner_publisher.first_name} ${partner_publisher.last_name}`;
      }
    }

    return {
      week_id: a.week_id,
      assignment_id: a.assignment_id,
      label:
        getAssignmentTypeLabel(a.assignment_id).replace(/\b\w/g, (c) => c.toUpperCase()) +
        partner_suffix,
      weeks_away,
      is_future: a.week_id > week_id,
      is_current: a.week_id === week_id,
    };
  };

  const past = publisher_assignments
    .filter((a) => a.week_id < week_id)
    .sort((a, b) => b.week_id.localeCompare(a.week_id))
    .slice(0, 5)
    .reverse()
    .map(to_row);

  const current = publisher_assignments.filter((a) => a.week_id === week_id).map(to_row);

  const future = publisher_assignments
    .filter((a) => a.week_id > week_id)
    .sort((a, b) => a.week_id.localeCompare(b.week_id))
    .map(to_row);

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
