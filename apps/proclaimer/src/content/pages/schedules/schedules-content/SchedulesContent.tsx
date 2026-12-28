import { IonList } from "@ionic/react";
import { NavItem } from "@amodeo/proclaimer/ui/components/navigation/nav-item/NavItem";
import { usePermissions } from "@amodeo/proclaimer/feature/permission";

export function SchedulesContent() {
  const permissions = usePermissions();
  const can_edit_av =
    permissions.has_av_overseer || permissions.has_congregation_admin || permissions.is_super_admin;

  return (
    <IonList>
      <NavItem label="Midweek Meeting" to="/schedules/midweek-meeting" />
      <NavItem label="Weekend Meeting" to="/schedules/weekend-meeting" />
      <NavItem label="Events" to="/schedules/events" />
      <NavItem label="Cleaning" to="/schedules/cleaning" />
      {can_edit_av && <NavItem label="AV & Attendants" to="/schedules/av-attendants" />}
    </IonList>
  );
}
