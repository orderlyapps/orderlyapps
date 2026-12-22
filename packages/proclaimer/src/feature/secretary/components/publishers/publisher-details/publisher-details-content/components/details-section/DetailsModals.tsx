import { useEffect, useRef, useState } from "react";
import {
  IonButton,
  IonButtons,
  IonContent,
  IonDatetime,
  IonHeader,
  IonIcon,
  IonItem,
  IonItemGroup,
  IonLabel,
  IonList,
  IonModal,
  IonNote,
  IonSearchbar,
  IonTitle,
  IonToolbar,
} from "@ionic/react";
import { checkmark } from "ionicons/icons";
import {
  familyHeadOptions,
  getPublisherDisplayName,
  type Publisher,
} from "@amodeo/proclaimer/feature/publisher";

interface DetailOption {
  value: string;
  label: string;
}

export function DetailOptionModal({
  is_open,
  title,
  options,
  selected,
  on_select,
  on_dismiss,
}: {
  is_open: boolean;
  title: string;
  options: DetailOption[];
  selected: string;
  on_select: (value: string) => void;
  on_dismiss: () => void;
}) {
  return (
    <IonModal isOpen={is_open} onDidDismiss={on_dismiss}>
      <IonHeader>
        <IonToolbar>
          <IonTitle>{title}</IonTitle>
          <IonButtons slot="end">
            <IonButton onClick={on_dismiss}>Close</IonButton>
          </IonButtons>
        </IonToolbar>
      </IonHeader>
      <IonContent>
        <IonList>
          {options.map((option) => (
            <IonItem
              key={option.value}
              button
              detail={false}
              onClick={() => on_select(option.value)}
            >
              <IonLabel>{option.label}</IonLabel>
              {selected === option.value && <IonIcon icon={checkmark} slot="end" color="primary" />}
            </IonItem>
          ))}
        </IonList>
      </IonContent>
    </IonModal>
  );
}

export function DetailDateModal({
  is_open,
  title,
  value,
  on_select,
  on_clear,
  on_dismiss,
}: {
  is_open: boolean;
  title: string;
  value: string | null;
  on_select: (date: string) => void;
  on_clear: () => void;
  on_dismiss: () => void;
}) {
  const datetime_value = value && /^\d{4}-\d{2}-\d{2}/.test(value) ? value.slice(0, 10) : null;
  return (
    <IonModal isOpen={is_open} onDidDismiss={on_dismiss}>
      <IonHeader>
        <IonToolbar>
          <IonTitle>{title}</IonTitle>
          <IonButtons slot="end">
            <IonButton onClick={on_dismiss}>Close</IonButton>
          </IonButtons>
        </IonToolbar>
      </IonHeader>
      <IonContent>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            padding: "8px 16px 24px",
          }}
        >
          <IonDatetime
            presentation="date"
            firstDayOfWeek={1}
            value={datetime_value}
            onIonChange={(event) => {
              const raw = event.detail.value;
              const date = (Array.isArray(raw) ? raw[0] : raw)?.slice(0, 10);
              if (date) {
                on_select(date);
              }
            }}
          />
          {value && (
            <IonButton fill="clear" onClick={on_clear}>
              Clear
            </IonButton>
          )}
        </div>
      </IonContent>
    </IonModal>
  );
}

export function FamilyHeadModal({
  is_open,
  publisher,
  publishers,
  on_save,
  on_dismiss,
}: {
  is_open: boolean;
  publisher: Publisher;
  publishers: Publisher[];
  on_save: (head_id: string | null) => void;
  on_dismiss: () => void;
}) {
  const [query, set_query] = useState("");

  // Render from the last non-null publisher — `publisher` goes null the moment
  // the parent starts dismissing, which would blank the header mid-animation.
  const last_publisher = useRef<Publisher | null>(null);
  if (publisher) last_publisher.current = publisher;
  const display_publisher = publisher ?? last_publisher.current;

  const was_open = useRef(false);
  useEffect(() => {
    const opened = is_open && !was_open.current;
    was_open.current = is_open;
    if (opened) {
      set_query("");
    }
  }, [is_open]);

  const candidates = display_publisher ? familyHeadOptions(display_publisher, publishers) : [];
  const normalized_query = query.trim().toLowerCase();
  const filtered = candidates.filter((p) => {
    if (normalized_query.length === 0) return true;
    const display_name = getPublisherDisplayName(p).toLowerCase();
    const natural_name = `${p.first_name} ${p.last_name}`.toLowerCase();
    return display_name.includes(normalized_query) || natural_name.includes(normalized_query);
  });

  const select = (head_id: string | null) => {
    on_save(head_id);
    on_dismiss();
  };

  return (
    <IonModal isOpen={is_open} onDidDismiss={on_dismiss}>
      <IonHeader>
        <IonToolbar>
          <IonTitle>Family Head</IonTitle>
          <IonButtons slot="end">
            <IonButton onClick={on_dismiss}>Close</IonButton>
          </IonButtons>
        </IonToolbar>
      </IonHeader>
      <IonContent>
        <IonSearchbar
          value={query}
          placeholder="Search publishers"
          onIonInput={(event) => set_query(event.detail.value ?? "")}
        />
        <IonList inset>
          <IonItemGroup>
            <IonItem button detail={false} onClick={() => select(null)}>
              <IonLabel>No family</IonLabel>
              {!display_publisher?.family_id ? (
                <IonIcon icon={checkmark} slot="end" color="primary" />
              ) : null}
            </IonItem>
            {filtered.map((p) => {
              const id = p.id;
              if (typeof id !== "string") return null;
              return (
                <IonItem key={id} button detail={false} onClick={() => select(id)}>
                  <IonLabel>{getPublisherDisplayName(p)}</IonLabel>
                  {id === display_publisher?.family_id ? (
                    <IonIcon icon={checkmark} slot="end" color="primary" />
                  ) : null}
                </IonItem>
              );
            })}
            {filtered.length === 0 && (
              <IonItem lines="none">
                <IonNote>No publishers found</IonNote>
              </IonItem>
            )}
          </IonItemGroup>
        </IonList>
      </IonContent>
    </IonModal>
  );
}
