import {
  IonPage,
  IonHeader,
  IonContent,
  IonToolbar,
  IonTitle,
  IonButtons,
  IonBackButton,
  IonButton,
  IonIcon,
} from "@ionic/react";
import { schoolOutline } from "ionicons/icons";
import { useRouteMatch } from "react-router-dom";
import { startOfWeek, format } from "date-fns";
import {
  MidweekSchedule,
  MidweekSchedulePdfDownloadButton,
  useCircuitVisitEvent,
  useCircuitAssemblyEvent,
  useConventionEvent,
} from "@amodeo/proclaimer/feature/midweek-meeting";
import { MidweekAssignmentsDisplay, MidweekAttendantsDisplay } from "@amodeo/proclaimer/feature/av";
import { usePermissions } from "@amodeo/proclaimer/feature/permission";

function MidweekMeetingPage() {
  const match = useRouteMatch<{ week_id?: string }>();
  const week_id =
    match?.params.week_id ?? format(startOfWeek(new Date(), { weekStartsOn: 1 }), "yyyy-MM-dd");

  const permissions = usePermissions();
  const can_manage_midweek =
    permissions.has_midweek_meeting_overseer ||
    permissions.has_congregation_admin ||
    permissions.is_super_admin;
  const can_download_schedule =
    permissions.has_elder ||
    permissions.has_midweek_meeting_overseer ||
    permissions.has_congregation_admin ||
    permissions.is_super_admin;

  const { event: circuit_visit_event } = useCircuitVisitEvent(week_id);
  const { event: circuit_assembly_event } = useCircuitAssemblyEvent(week_id);
  const { event: convention_event } = useConventionEvent(week_id);
  const meeting_replaced = Boolean(
    circuit_visit_event || circuit_assembly_event || convention_event,
  );

  return (
    <IonPage>
      <IonHeader>
        <IonToolbar>
          <IonButtons slot="start">
            <IonBackButton />
          </IonButtons>
          <IonTitle>Midweek Meeting</IonTitle>
          <IonButtons slot="end">
            {can_download_schedule && <MidweekSchedulePdfDownloadButton icon_only />}
            {can_manage_midweek && !meeting_replaced && (
              <IonButton
                fill="clear"
                aria-label="Add Second School"
                routerLink={`/schedules/midweek-meeting/${week_id}/assignment/chairman_2`}
              >
                <IonIcon icon={schoolOutline} slot="icon-only" />
              </IonButton>
            )}
          </IonButtons>
        </IonToolbar>
      </IonHeader>
      <IonContent className="remove-top-padding no-gutter">
        <MidweekSchedule week_id={week_id} base_path="/schedules/midweek-meeting" />
        <MidweekAssignmentsDisplay week_id={week_id} />
        <MidweekAttendantsDisplay week_id={week_id} />
      </IonContent>
    </IonPage>
  );
}

export default MidweekMeetingPage;
