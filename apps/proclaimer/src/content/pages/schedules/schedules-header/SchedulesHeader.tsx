import { IonToolbar, IonTitle, IonButtons } from "@ionic/react";
import { AssignmentsPdfDownloadButton } from "@amodeo/proclaimer/feature/assignments";
import { usePermissions } from "@amodeo/proclaimer/feature/permission";

export function SchedulesHeader() {
  const permissions = usePermissions();
  const can_download_assignments = permissions.has_congregation_admin || permissions.is_super_admin;

  return (
    <IonToolbar>
      <IonTitle>Schedules</IonTitle>
      <IonButtons slot="end">
        {can_download_assignments && <AssignmentsPdfDownloadButton icon_only />}
      </IonButtons>
    </IonToolbar>
  );
}
