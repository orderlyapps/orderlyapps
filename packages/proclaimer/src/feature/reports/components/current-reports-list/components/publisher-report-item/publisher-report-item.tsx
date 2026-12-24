import { useState, type CSSProperties } from "react";
import { IonButton, IonIcon, IonItem, IonLabel } from "@ionic/react";
import { chatboxOutline, checkmarkCircle, closeCircle } from "ionicons/icons";
import type { Publisher } from "@amodeo/proclaimer/feature/publisher";
import { getPublisherDisplayName } from "@amodeo/proclaimer/feature/publisher";
import { PublisherReportModal } from "../../../publisher-record/components/publisher-report-modal/publisher-report-modal.tsx";
import { usePublisherReports } from "../../../publisher-record/hooks/use-publisher-reports.ts";
import { creditHourLines } from "../../../../utils/credit-hours.ts";
import { smsUriWithBody } from "../../../../utils/sms-uri.ts";

interface PublisherReportItemProps {
  publisher: Publisher;
  date: string;
  phone?: string | null;
}

export function PublisherReportItem({ publisher, date, phone }: PublisherReportItemProps) {
  const [is_open, set_is_open] = useState(false);
  const { confidential_id, reports, isLoading } = usePublisherReports(publisher.id);
  const report = reports.find((r) => r.date.slice(0, 7) === date.slice(0, 7));
  const publisher_name = getPublisherDisplayName(publisher, "last_first");
  const editable = confidential_id != null;

  const remindPublisher = () => {
    const name = publisher.display_name?.trim() || publisher.first_name || "there";
    const body = `Hi ${name}, just a reminder for reports for last month`;
    window.location.href = smsUriWithBody(phone ?? undefined, body);
  };

  return (
    <>
      <IonItem
        button={editable}
        detail={false}
        onClick={editable ? () => set_is_open(true) : undefined}
      >
        <IonLabel className="ion-text-wrap">
          <h2>{publisher_name}</h2>
          {report ? (
            <p style={{ display: "flex", columnGap: 12 }}>
              <span style={{ width: "5.5em", flexShrink: 0, textAlign: "left" }}>
                {report.hours != null && report.hours > 0
                  ? `${report.hours} ${report.hours === 1 ? "hr" : "hrs"}`
                  : null}
              </span>
              <span style={{ width: "8em", flexShrink: 0, textAlign: "left" }}>
                {report.bible_studies != null && report.bible_studies > 0
                  ? `${report.bible_studies} ${report.bible_studies === 1 ? "study" : "studies"}`
                  : null}
              </span>
              <span style={{ width: "4em", flexShrink: 0, textAlign: "left" }}>
                {report.aux_pio ? "Aux" : null}
              </span>
            </p>
          ) : null}
          {report
            ? creditHourLines(report.credit_hours).map((line) => <p key={line}>{line}</p>)
            : null}
          {report?.comments ? <p>{report.comments}</p> : null}
        </IonLabel>
        {report ? (
          <IonIcon
            slot="end"
            icon={report.active ? checkmarkCircle : closeCircle}
            color={report.active ? "success" : "danger"}
            style={{ fontSize: 24 }}
          />
        ) : (
          <IonButton
            slot="end"
            size="small"
            fill="clear"
            color="primary"
            aria-label={`Remind ${publisher_name} to submit their report`}
            style={
              {
                margin: 0,
                "--padding-top": "0px",
                "--padding-bottom": "0px",
                "--padding-start": "0px",
                "--padding-end": "0px",
              } as CSSProperties
            }
            onClick={(event) => {
              event.stopPropagation();
              remindPublisher();
            }}
          >
            <IonIcon slot="icon-only" icon={chatboxOutline} style={{ fontSize: 24 }} />
          </IonButton>
        )}
      </IonItem>
      {confidential_id && (
        <PublisherReportModal
          is_open={is_open}
          on_dismiss={() => set_is_open(false)}
          publisher_name={publisher_name}
          confidential_id={confidential_id}
          group_id={publisher.group_id ?? null}
          publisher_type={publisher.type}
          date={date}
          reports={reports}
          is_loading={isLoading}
        />
      )}
    </>
  );
}
