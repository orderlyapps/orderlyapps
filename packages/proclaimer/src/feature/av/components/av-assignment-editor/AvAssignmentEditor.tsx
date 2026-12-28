import { useMemo } from "react";
import {
  IonButton,
  IonContent,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonNote,
  useIonAlert,
} from "@ionic/react";
import { trashOutline } from "ionicons/icons";
import { Space } from "@amodeo/proclaimer/ui/components/layout/space/Space";
import { Spinner } from "@amodeo/proclaimer/ui/components/display/spinner/Spinner";
import { usePermissions } from "@amodeo/proclaimer/feature/permission";
import { getPublisherDisplayName, type Publisher } from "@amodeo/proclaimer/feature/publisher";
import { computeWeekendAssignmentStats } from "@amodeo/proclaimer/feature/weekend";
import { useAvAssignmentEditor } from "../../hooks/use-av-assignment-editor.ts";
import { useAvSelectorSettings } from "../../hooks/use-av-selector-settings.ts";
import { avParticipationTypesByPublisher } from "../../utils/av-assignments.ts";
import { AvListOptions } from "./components/av-list-options/AvListOptions.tsx";
import { AvPublisherList } from "./components/av-publisher-list/AvPublisherList.tsx";
import type { AvAssignmentID } from "../../schemas/av-assignment.ts";

const SECTION_COLOR_VARS: Record<string, string> = {
  medium: "var(--ion-color-medium)",
  jw_slate: "var(--ion-color-jw_slate, var(--ion-color-medium))",
  jw_brown: "var(--ion-color-jw_brown, var(--ion-color-medium))",
  jw_red: "var(--ion-color-jw_red, var(--ion-color-medium))",
};

interface AvAssignmentEditorProps {
  week_id: string;
  assignment_id: string;
}

export function AvAssignmentEditor({ week_id, assignment_id }: AvAssignmentEditorProps) {
  const permissions = usePermissions();
  const [present_alert] = useIonAlert();
  const can_edit =
    permissions.has_av_overseer || permissions.has_congregation_admin || permissions.is_super_admin;

  const {
    is_loading,
    is_error,
    retry,
    congregation_id,
    item,
    participation_id,
    assignment,
    assignee,
    publishers,
    participations,
    stat_events,
    select_assignee,
    remove_assignee,
    remove_participant,
  } = useAvAssignmentEditor({ week_id, assignment_id, can_edit });

  const settings_api = useAvSelectorSettings(participation_id);

  const participation_types = useMemo(
    () => avParticipationTypesByPublisher(participations),
    [participations],
  );

  const stats = useMemo(
    () =>
      participation_id
        ? computeWeekendAssignmentStats(
            stat_events,
            week_id,
            participation_id,
            settings_api.settings.stat_participation_types,
          )
        : new Map(),
    [stat_events, participation_id, settings_api.settings.stat_participation_types, week_id],
  );

  const assignment_label = `${item.title}${item.subtitle ? ` (${item.subtitle})` : ""}`;

  function confirm_remove() {
    if (!assignee) return;
    const name = getPublisherDisplayName(assignee);
    void present_alert({
      header: "Remove Assignment",
      message: `Remove ${name} as ${item.title}?`,
      buttons: [
        { text: "Cancel", role: "cancel" },
        { text: "Remove", role: "destructive", handler: () => remove_assignee() },
      ],
    });
  }

  function handleSelect(publisher: Publisher) {
    if (publisher.id) {
      select_assignee(publisher.id);
    }
  }

  if (is_error) {
    return (
      <div style={{ padding: "40px 24px", textAlign: "center" }}>
        <IonNote color="danger">Failed to load the assignment.</IonNote>
        <div>
          <IonButton fill="clear" size="small" onClick={retry}>
            Try Again
          </IonButton>
        </div>
      </div>
    );
  }

  if (is_loading) {
    return <Spinner centered />;
  }

  if (!participation_id) {
    return (
      <div style={{ padding: "40px 24px", textAlign: "center" }}>
        <IonNote color="medium">Unknown AV assignment.</IonNote>
      </div>
    );
  }

  return (
    <>
      <IonHeader>
        <IonList inset>
          <IonItem lines="none">
            <IonLabel>
              <div
                style={{
                  fontSize: 17,
                  fontWeight: 700,
                  color: SECTION_COLOR_VARS[item.color] ?? SECTION_COLOR_VARS.medium,
                }}
              >
                {item.title}
              </div>
              {item.subtitle && (
                <div
                  style={{
                    paddingTop: 3,
                    fontSize: 14,
                    color: "var(--ion-color-medium)",
                    whiteSpace: "normal",
                  }}
                >
                  {item.subtitle}
                </div>
              )}
            </IonLabel>
          </IonItem>
        </IonList>
        {assignee && (
          <IonList inset>
            <IonItem lines="none">
              <IonLabel>
                <div style={{ fontSize: 12, color: "var(--ion-color-medium)" }}>Assigned to</div>
                <div style={{ fontSize: 16 }}>{getPublisherDisplayName(assignee)}</div>
              </IonLabel>
              {can_edit && (
                <IonButton
                  fill="clear"
                  slot="end"
                  aria-label={`Remove ${item.title}`}
                  onClick={confirm_remove}
                >
                  <IonIcon icon={trashOutline} color="danger" />
                </IonButton>
              )}
            </IonItem>
          </IonList>
        )}
      </IonHeader>
      <IonContent className="content-wide remove-top-padding remove-bottom-padding">
        <Space />
        <AvListOptions
          participation_type={participation_id}
          can_edit={can_edit}
          sort_by={settings_api.settings.sort_by}
          stat_types={settings_api.settings.stat_participation_types}
          on_sort_by_change={(sort_by) => settings_api.setSettings({ sort_by })}
          on_stat_types_change={(stat_participation_types) =>
            settings_api.setSettings({ stat_participation_types })
          }
        />
        <AvPublisherList
          publishers={publishers}
          selected_id={assignment?.participant_id}
          participation_type={participation_id}
          participation_types={participation_types}
          stats={stats}
          sort_by={settings_api.settings.sort_by}
          week_id={week_id}
          assignment_id={assignment_id as AvAssignmentID}
          congregation_id={congregation_id}
          participations={participations}
          assignment_label={assignment_label}
          on_select={handleSelect}
          on_remove_participant={remove_participant}
        />
      </IonContent>
    </>
  );
}
