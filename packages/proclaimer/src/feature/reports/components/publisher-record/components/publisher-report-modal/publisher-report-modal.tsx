import { useEffect, useRef, useState } from "react";
import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonInput,
  IonItem,
  IonLabel,
  IonList,
  IonListHeader,
  IonNote,
  IonTitle,
  IonToggle,
  IonToolbar,
  IonTextarea,
} from "@ionic/react";
import { addOutline, trashOutline } from "ionicons/icons";
import { ResponsiveModal } from "@amodeo/proclaimer/ui/components/display/responsive-modal/ResponsiveModal";
import { MonthNavigation } from "@amodeo/proclaimer/ui/components/navigation/month-navigation/MonthNavigation";
import { makeCompositeKey } from "@amodeo/proclaimer/database/util/composite-key";
import { getStoredCongregation } from "@amodeo/proclaimer/feature/congregation";
import { reportCollection } from "../../../../collections/report.ts";
import type { Report } from "../../../../schemas/report.ts";
import type { Publisher } from "@amodeo/proclaimer/feature/publisher";
import { formatMonth } from "../../utils/format-month.ts";
import {
  HourCreditsModal,
  type CreditHours,
} from "./components/hour-credits-modal/hour-credits-modal.tsx";

const REGULAR_PIONEER_TYPE = "regular_pioneer";
const SPECIAL_PIONEER_TYPE = "special_pioneer";
const CONTINUOUS_AUXILIARY_TYPE = "continuous_auxiliary";

const CREDIT_HOUR_LABELS: Record<string, string> = {
  ldc: "LDC",
  bethel: "Bethel",
  hlc: "HLC",
  school: "School",
};

interface ReportDraft {
  active: boolean;
  hours: number | null;
  bible_studies: number | null;
  credit_hours: CreditHours | null;
  aux_pio: boolean;
  reg_pio: boolean;
  spe_pio: boolean;
  reported_elsewhere: boolean;
  comments: string | null;
}

function draftFrom(report: Report | undefined, publisherType: Publisher["type"] | undefined) {
  return {
    active: report?.active ?? false,
    hours: report?.hours ?? null,
    bible_studies: report?.bible_studies ?? null,
    credit_hours: (report?.credit_hours ?? null) as CreditHours | null,
    aux_pio: (report?.aux_pio ?? false) || publisherType === CONTINUOUS_AUXILIARY_TYPE,
    reg_pio: (report?.reg_pio ?? false) || publisherType === REGULAR_PIONEER_TYPE,
    spe_pio: (report?.spe_pio ?? false) || publisherType === SPECIAL_PIONEER_TYPE,
    reported_elsewhere: report?.reported_elsewhere ?? false,
    comments: report?.comments ?? null,
  } satisfies ReportDraft;
}

// hours and bible_studies are smallint columns — whole numbers 0–32767 only.
function parseCount(value: string | null | undefined): number | null {
  if (value == null || value.trim() === "") {
    return null;
  }
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    return null;
  }
  return Math.min(Math.max(Math.trunc(parsed), 0), 32767);
}

interface PublisherReportModalProps {
  is_open: boolean;
  on_dismiss: () => void;
  publisher_name: string;
  confidential_id: string;
  group_id: string | null;
  publisher_type: Publisher["type"] | undefined;
  date: string;
  reports: Report[];
  is_loading: boolean;
}

export function PublisherReportModal({
  is_open,
  on_dismiss,
  publisher_name,
  confidential_id,
  group_id,
  publisher_type,
  date,
  reports,
  is_loading,
}: PublisherReportModalProps) {
  const [month, set_month] = useState(date.slice(0, 7));
  const selected_date = `${month}-01`;
  const existing_report = reports.find((r) => r.date.slice(0, 7) === month);

  const [draft, set_draft] = useState<ReportDraft>(() => draftFrom(undefined, publisher_type));
  const [save_error, set_save_error] = useState<string | null>(null);
  const [credits_open, set_credits_open] = useState(false);

  // Seed the draft when the modal opens or the month changes — but not when
  // `reports` refetches mid-edit, which would wipe in-progress changes.
  const seeded_month = useRef<string | null>(null);
  useEffect(() => {
    if (!is_open) {
      seeded_month.current = null;
      return;
    }
    if (is_loading || seeded_month.current === month) {
      return;
    }
    seeded_month.current = month;
    set_draft(draftFrom(existing_report, publisher_type));
    set_save_error(null);
  }, [is_open, is_loading, month, existing_report, publisher_type]);

  const is_regular_pioneer = publisher_type === REGULAR_PIONEER_TYPE;
  const is_special_pioneer = publisher_type === SPECIAL_PIONEER_TYPE;
  const show_hours = draft.reg_pio || draft.spe_pio || draft.aux_pio;

  const month_name = formatMonth(selected_date);

  const update = (patch: Partial<ReportDraft>) =>
    set_draft((current) => ({ ...current, ...patch }));

  const remove_credit = (key: string) =>
    set_draft((current) => {
      const next = { ...current.credit_hours };
      delete next[key as keyof CreditHours];
      return {
        ...current,
        credit_hours: Object.keys(next).length > 0 ? next : null,
      };
    });

  const handle_save = () => {
    const congregation_id = getStoredCongregation()?.id;
    if (!congregation_id) {
      set_save_error("No congregation selected.");
      return;
    }

    const payload = {
      active: draft.active,
      aux_pio: draft.aux_pio,
      reg_pio: draft.reg_pio || is_regular_pioneer,
      spe_pio: draft.spe_pio || is_special_pioneer,
      reported_elsewhere: draft.reported_elsewhere,
      hours: draft.hours,
      bible_studies: draft.bible_studies,
      credit_hours:
        draft.credit_hours != null && Object.keys(draft.credit_hours).length > 0
          ? draft.credit_hours
          : null,
      comments: draft.comments?.trim() || null,
    };

    try {
      if (existing_report) {
        reportCollection.update(
          makeCompositeKey(confidential_id, existing_report.congregation_id, existing_report.date),
          (report_draft) => {
            report_draft.active = payload.active;
            report_draft.aux_pio = payload.aux_pio;
            report_draft.reg_pio = payload.reg_pio;
            report_draft.spe_pio = payload.spe_pio;
            report_draft.reported_elsewhere = payload.reported_elsewhere;
            report_draft.hours = payload.hours;
            report_draft.bible_studies = payload.bible_studies;
            report_draft.credit_hours = payload.credit_hours;
            report_draft.comments = payload.comments;
            if (report_draft.group_id == null && group_id != null) {
              report_draft.group_id = group_id;
            }
          },
        );
      } else {
        reportCollection.insert({
          confidential_id,
          congregation_id,
          group_id,
          date: selected_date,
          ...payload,
        });
      }
    } catch (err) {
      set_save_error(err instanceof Error ? err.message : "Couldn't save the report.");
      return;
    }
    on_dismiss();
  };

  return (
    <ResponsiveModal
      isOpen={is_open}
      fullscreen={false}
      onWillPresent={() => set_month(date.slice(0, 7))}
      onDidDismiss={on_dismiss}
    >
      <IonHeader>
        <IonToolbar>
          <IonTitle>{month_name}</IonTitle>
          <IonButtons slot="start">
            <IonButton onClick={on_dismiss}>Cancel</IonButton>
          </IonButtons>
          <IonButtons slot="end">
            <IonButton onClick={handle_save} disabled={is_loading}>
              Save
            </IonButton>
          </IonButtons>
        </IonToolbar>
      </IonHeader>
      <IonContent>
        <IonList inset>
          <MonthNavigation month={month} on_change={set_month} />
          <IonListHeader>
            <IonLabel className="ion-text-center" style={{ fontSize: "1.25rem" }}>
              {publisher_name}
            </IonLabel>
          </IonListHeader>
          <IonItem style={{ paddingTop: 16 }}>
            <IonToggle
              checked={draft.active}
              onIonChange={(event) => update({ active: event.detail.checked })}
            >
              Shared in Ministry
            </IonToggle>
          </IonItem>
          <IonItem>
            <IonInput
              label="Bible Studies"
              type="number"
              inputmode="numeric"
              min={0}
              disabled={is_loading || !draft.active}
              style={{ textAlign: "right" }}
              value={draft.bible_studies ?? ""}
              onIonInput={(event) => update({ bible_studies: parseCount(event.detail.value) })}
            />
          </IonItem>
          {!is_regular_pioneer && !is_special_pioneer && (
            <IonItem>
              <IonToggle
                checked={draft.aux_pio}
                disabled={is_loading || !draft.active}
                onIonChange={(event) => {
                  const checked = event.detail.checked;
                  update({ aux_pio: checked, ...(checked ? {} : { hours: null }) });
                }}
              >
                Auxiliary pioneer
              </IonToggle>
            </IonItem>
          )}
          {show_hours && (
            <IonItem>
              <IonInput
                label="Hours"
                type="number"
                inputmode="numeric"
                min={0}
                disabled={is_loading || !draft.active}
                style={{ textAlign: "right" }}
                value={draft.hours ?? ""}
                onIonInput={(event) => update({ hours: parseCount(event.detail.value) })}
              />
            </IonItem>
          )}
          <IonItem>
            <IonTextarea
              label="Comments"
              labelPlacement="stacked"
              autoGrow
              disabled={is_loading}
              value={draft.comments ?? ""}
              onIonInput={(event) => {
                const value = event.detail.value;
                update({ comments: value && value.length > 0 ? value : null });
              }}
            />
          </IonItem>
          {Object.entries(draft.credit_hours ?? {})
            .filter(([, hours]) => typeof hours === "number")
            .map(([key, hours]) => (
              <IonItem key={key}>
                <IonLabel>{CREDIT_HOUR_LABELS[key] ?? key}</IonLabel>
                <IonNote slot="end">
                  {hours} {hours === 1 ? "hr" : "hrs"}
                </IonNote>
                <IonButton
                  slot="end"
                  fill="clear"
                  color="danger"
                  aria-label={`Remove ${CREDIT_HOUR_LABELS[key] ?? key} credit`}
                  onClick={() => remove_credit(key)}
                >
                  <IonIcon slot="icon-only" icon={trashOutline} />
                </IonButton>
              </IonItem>
            ))}
          {(is_regular_pioneer || is_special_pioneer) && (
            <IonItem lines="none">
              <div style={{ width: "100%", display: "flex", justifyContent: "center" }}>
                <IonButton
                  fill="clear"
                  color="primary"
                  disabled={is_loading}
                  onClick={() => set_credits_open(true)}
                >
                  <IonIcon slot="start" icon={addOutline} />
                  Add Credits
                </IonButton>
              </div>
            </IonItem>
          )}
          {save_error != null && (
            <IonItem lines="none">
              <IonNote color="danger">{save_error}</IonNote>
            </IonItem>
          )}
        </IonList>
      </IonContent>
      <HourCreditsModal
        is_open={credits_open}
        on_dismiss={() => set_credits_open(false)}
        on_save={(credits: CreditHours) => update({ credit_hours: credits })}
        initial_values={draft.credit_hours ?? {}}
      />
    </ResponsiveModal>
  );
}
