import { type ReactNode, useState } from "react";
import {
  IonButton,
  IonIcon,
  IonItem,
  IonItemGroup,
  IonLabel,
  IonList,
  IonNote,
  IonSearchbar,
  IonSpinner,
} from "@ionic/react";
import { checkmark } from "ionicons/icons";
import { getPublisherDisplayName, type Publisher } from "@amodeo/proclaimer/feature/publisher";

interface PublisherSelectProps {
  publishers: Publisher[];
  selected_id?: string;
  is_loading?: boolean;
  error?: Error | null;
  can_retry?: boolean;
  on_retry?: () => void;
  on_select?: (publisher_id: string) => void;
  children?: ReactNode;
}

export function PublisherSelect({
  publishers,
  selected_id,
  is_loading,
  error,
  can_retry,
  on_retry,
  on_select,
  children,
}: PublisherSelectProps) {
  const [query, set_query] = useState("");

  const normalized_query = query.trim().toLowerCase();
  const filtered_publishers = publishers.filter((publisher) => {
    if (normalized_query.length === 0) return true;
    const display_name = getPublisherDisplayName(publisher).toLowerCase();
    const natural_name = `${publisher.first_name} ${publisher.last_name}`.toLowerCase();
    return display_name.includes(normalized_query) || natural_name.includes(normalized_query);
  });

  return (
    <>
      <IonSearchbar
        value={query}
        placeholder="Search publishers"
        onIonInput={(event) => {
          set_query(event.detail.value ?? "");
        }}
      />
      <IonList inset>
        <IonItemGroup>
          {is_loading ? (
            <IonItem lines="none">
              <IonSpinner name="crescent" />
              <IonNote className="ion-padding-start">Loading publishers…</IonNote>
            </IonItem>
          ) : null}
          {error ? (
            <IonItem lines="none">
              <IonNote color="danger">{error.message || "Failed to load publishers"}</IonNote>
              {can_retry ? (
                <IonButton slot="end" size="small" fill="outline" onClick={on_retry}>
                  Retry
                </IonButton>
              ) : null}
            </IonItem>
          ) : null}
          {!is_loading && !error && filtered_publishers.length === 0 ? (
            <IonItem lines="none">
              <IonNote>No publishers found</IonNote>
            </IonItem>
          ) : null}
          {filtered_publishers.map((publisher) => {
            const id = publisher.id;
            if (!id) return null;
            return (
              <IonItem
                key={id}
                button
                detail={false}
                onClick={() => {
                  on_select?.(id);
                }}
              >
                <IonLabel>{getPublisherDisplayName(publisher)}</IonLabel>
                {id === selected_id ? (
                  <IonIcon icon={checkmark} slot="end" color="primary" />
                ) : null}
              </IonItem>
            );
          })}
          {children}
        </IonItemGroup>
      </IonList>
    </>
  );
}
