import { useLiveQuery } from "@tanstack/react-db";
import { IonList } from "@ionic/react";
import { WeekNavigation } from "@amodeo/proclaimer/ui/components/navigation/week-navigation/WeekNavigation";
import { Spinner } from "@amodeo/proclaimer/ui/components/display/spinner/Spinner";
import { avAssignmentCollection } from "../../collections/av-assignment.ts";
import { publisherCollection, type Publisher } from "@amodeo/proclaimer/feature/publisher";
import type { AvAssignment } from "../../schemas/av-assignment.ts";
import { getStoredCongregation } from "@amodeo/proclaimer/feature/congregation";
import { getAvAssignmentRows } from "../../utils/get-av-assignment-rows.ts";
import { AvAssignmentCard } from "./av-assignment-card/AvAssignmentCard.tsx";
import { SectionHeader } from "../../../midweek-meeting/components/schedule/midweek-schedule/components/section-header/SectionHeader.tsx";

export interface AvScheduleProps {
  week_id: string;
  base_path: string;
}

export function AvSchedule({ week_id, base_path }: AvScheduleProps) {
  const congregation_id = getStoredCongregation()?.id;

  const { data: allAssignments } = useLiveQuery((q) => q.from({ aa: avAssignmentCollection }));
  const { data: allPublishers } = useLiveQuery((q) =>
    q.from({ p: publisherCollection }).orderBy(({ p }) => p.last_name),
  );

  const is_loading = allAssignments === undefined || allPublishers === undefined;

  if (is_loading) return <Spinner className="flex-center" />;

  const assignments = ((allAssignments as AvAssignment[] | undefined) ?? []).filter(
    (a) => !congregation_id || a.congregation_id === congregation_id,
  );

  const publishers = ((allPublishers as Publisher[] | undefined) ?? []).filter(
    (p) => !congregation_id || p.congregation_id === congregation_id,
  );

  const rows = getAvAssignmentRows(week_id, base_path, assignments, publishers);

  const sections = (["midweek", "weekend"] as const).flatMap((meeting) =>
    [
      {
        title: "Audio & Video",
        roles: ["audio", "video", "platform", "zoom", "microphone_1", "microphone_2"],
      },
      { title: "Attendants", roles: ["entrance", "auditorium"] },
    ].map(({ title, roles }) => ({
      id: `${meeting}-${title}`,
      title: `${meeting === "midweek" ? "Midweek" : "Weekend"} ${title}`,
      rows: roles.flatMap((role) => {
        const row = rows.find((row) => row.id === `${role}_${meeting}`);
        return row ? [row] : [];
      }),
    })),
  );

  return (
    <>
      <WeekNavigation week_id={week_id} />
      {sections.map((section) => (
        <div key={section.id}>
          <SectionHeader title={section.title} color="medium" />
          <IonList inset lines="none" style={{ marginTop: 4 }}>
            {section.rows.map((row, index) => (
              <AvAssignmentCard key={row.id} {...row} is_last={index === section.rows.length - 1} />
            ))}
          </IonList>
        </div>
      ))}
    </>
  );
}
