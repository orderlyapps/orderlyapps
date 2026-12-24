import { useMemo, useState } from "react";
import {
  IonItem,
  IonLabel,
  IonList,
  IonNote,
  IonSelect,
  IonSelectOption,
  IonToggle,
} from "@ionic/react";
import { Body } from "@amodeo/proclaimer/ui/components/display/text/body/Body";
import { getPreviousMonthDate } from "../../utils/report-date.ts";
import { useCongregationGroups } from "@amodeo/proclaimer/feature/congregation";
import { usePublisherPhoneLookup } from "@amodeo/proclaimer/feature/publisher-local";
import type { Group } from "@amodeo/proclaimer/feature/group";
import type { Publisher } from "@amodeo/proclaimer/feature/publisher";
import { usePermissionedPublishers } from "./hooks/use-permissioned-publishers.ts";
import { useReportedPublisherIds } from "./hooks/use-reported-publisher-ids.ts";
import { PublisherReportItem } from "./components/publisher-report-item/publisher-report-item.tsx";

const ALL_GROUPS = "all";

interface PublisherGroupSection {
  group_id: string;
  group: Group | null;
  publishers: Publisher[];
}

function GroupHeader({ label }: { label: string }) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 10,
        maxWidth: "var(--content-max-width, 720px)",
        margin: "0 auto",
        padding: "18px 20px 6px",
        color: "var(--ion-color-primary)",
        fontSize: 12,
        fontWeight: 700,
        letterSpacing: "0.06em",
        textTransform: "uppercase",
      }}
    >
      <span>{label}</span>
      <span
        style={{
          flex: 1,
          height: 1,
          background: "color-mix(in srgb, var(--ion-color-primary) 35%, transparent)",
        }}
      />
    </div>
  );
}

export function CurrentReportsList() {
  const { publishers, has_access, isLoading } = usePermissionedPublishers();
  const { groups } = useCongregationGroups();
  const phone_lookup = usePublisherPhoneLookup();
  const report_date = getPreviousMonthDate();
  const { reported_publisher_ids } = useReportedPublisherIds(report_date);
  const [show_missing_only, set_show_missing_only] = useState(false);
  const [selected_group_id, set_selected_group_id] = useState<string>(ALL_GROUPS);

  const sections = useMemo<PublisherGroupSection[]>(() => {
    const members_by_group = new Map<string, Publisher[]>();
    for (const publisher of publishers) {
      if (
        !publisher.group_id ||
        (show_missing_only && publisher.id != null && reported_publisher_ids.has(publisher.id)) ||
        (selected_group_id !== ALL_GROUPS && publisher.group_id !== selected_group_id)
      ) {
        continue;
      }
      const members = members_by_group.get(publisher.group_id) ?? [];
      members.push(publisher);
      members_by_group.set(publisher.group_id, members);
    }

    const result: PublisherGroupSection[] = [];
    const seen = new Set<string>();
    for (const group of groups) {
      if (!group.id) continue;
      const members = members_by_group.get(group.id);
      if (members) {
        seen.add(group.id);
        result.push({ group_id: group.id, group, publishers: members });
      }
    }
    for (const [group_id, members] of members_by_group) {
      if (!seen.has(group_id)) {
        result.push({ group_id, group: null, publishers: members });
      }
    }
    return result;
  }, [groups, publishers, reported_publisher_ids, selected_group_id, show_missing_only]);

  const group_options = useMemo(() => {
    const group_ids = new Set(publishers.map((p) => p.group_id).filter(Boolean));
    return groups.filter((g) => g.id != null && group_ids.has(g.id));
  }, [groups, publishers]);

  if (isLoading) {
    return (
      <IonItem lines="none" className="ion-text-center ion-margin ion-padding">
        <IonLabel color="medium">Loading...</IonLabel>
      </IonItem>
    );
  }

  if (!has_access) {
    return (
      <IonItem lines="none" className="ion-padding">
        <IonLabel>
          <Body color="medium">You do not have permission to edit any group reports.</Body>
        </IonLabel>
      </IonItem>
    );
  }

  return (
    <>
      <IonList style={{ marginBottom: 24 }}>
        {group_options.length > 1 ? (
          <IonItem>
            <IonSelect
              label="Group"
              interface="popover"
              value={selected_group_id}
              onIonChange={(event) => set_selected_group_id(event.detail.value || ALL_GROUPS)}
            >
              <IonSelectOption value={ALL_GROUPS}>All groups</IonSelectOption>
              {group_options.map((group) => (
                <IonSelectOption key={group.id} value={group.id}>
                  {group.name}
                </IonSelectOption>
              ))}
            </IonSelect>
          </IonItem>
        ) : null}
        <IonItem>
          <IonLabel>Missing Only</IonLabel>
          <IonToggle
            slot="end"
            checked={show_missing_only}
            onIonChange={(event) => set_show_missing_only(event.detail.checked)}
          />
        </IonItem>
      </IonList>
      {sections.length === 0 ? (
        <IonList>
          <IonItem lines="none">
            <IonNote>No publishers found.</IonNote>
          </IonItem>
        </IonList>
      ) : (
        sections.map((section) => (
          <div key={section.group_id}>
            {selected_group_id === ALL_GROUPS && (
              <GroupHeader label={section.group?.name ?? "Unknown group"} />
            )}
            <IonList inset lines="none" style={{ marginTop: 4, marginBottom: 8 }}>
              {section.publishers.map((publisher) => (
                <PublisherReportItem
                  key={publisher.id ?? publisher.last_name}
                  publisher={publisher}
                  date={report_date}
                  phone={publisher.id ? phone_lookup(publisher.id) : null}
                />
              ))}
            </IonList>
          </div>
        ))
      )}
    </>
  );
}
