import { IonButton, IonIcon, IonItem, IonLabel } from "@ionic/react";
import { chatboxOutline, musicalNotesOutline, personOutline } from "ionicons/icons";
import type { IonicColor } from "../../../../../../../ui/types/ionic-color.ts";
import type { MeetingItemKind, MeetingProgramItem } from "../../types.ts";
import { SECTION_COLOR_VARS } from "../section-header/SectionHeader.tsx";

const HIGHLIGHTED_NAME_STYLE = {
  fontWeight: 700,
  fontSize: 16,
  color: "var(--ion-color-primary)",
} as const;

function AssigneeLine({
  text,
  prefix,
  name,
  muted,
  highlight,
}: {
  text?: string;
  /** Muted label rendered before the name, e.g. "Assistant: ". */
  prefix?: string;
  /** When set, rendered after `prefix` (highlightable on its own). */
  name?: string;
  muted?: boolean;
  highlight?: boolean;
}) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 6,
        paddingTop: 3,
        fontSize: 14,
        color: muted ? "var(--ion-color-medium)" : "var(--ion-text-color)",
      }}
    >
      <IonIcon
        icon={personOutline}
        style={{ fontSize: 13, color: "var(--ion-color-medium)", flexShrink: 0 }}
      />
      <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
        {prefix}
        <span style={highlight ? HIGHLIGHTED_NAME_STYLE : undefined}>{name ?? text}</span>
      </span>
    </div>
  );
}

const ITEM_ICON: Partial<Record<MeetingItemKind, string>> = {
  song: musicalNotesOutline,
};

export interface MeetingItemMessageAction {
  /** Link opened when the button is tapped, e.g. a prefilled `sms:` URI. */
  href: string;
  /** Accessible label, e.g. "Message Cher Fisher". */
  label: string;
}

export function MeetingItemRow({
  item,
  color,
  is_last,
  href,
  current_publisher_id,
  message_action,
}: {
  item: MeetingProgramItem;
  color: IonicColor;
  is_last: boolean;
  /** When set the row renders as a link (e.g. to an assignment editor). */
  href?: string;
  /** Publisher id of the signed-in user; their assigned names render highlighted. */
  current_publisher_id?: string;
  /** When set, renders a trailing icon button (e.g. to message the assignee). */
  message_action?: MeetingItemMessageAction;
}) {
  const colorVar = SECTION_COLOR_VARS[color] ?? SECTION_COLOR_VARS.medium;
  const icon = ITEM_ICON[item.kind];
  const isCurrentUser = (publisher_id?: string) =>
    publisher_id !== undefined && publisher_id === current_publisher_id;

  return (
    <IonItem
      lines={is_last ? "none" : "inset"}
      style={{ "--min-height": "46px" }}
      button={href !== undefined}
      detail={false}
      routerLink={href}
    >
      <div slot="start" style={{ width: 26, display: "flex", justifyContent: "center" }}>
        {icon ? (
          <IonIcon icon={icon} style={{ fontSize: 18, color: colorVar }} />
        ) : item.part_number !== undefined ? (
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              minWidth: 22,
              height: 22,
              padding: "0 5px",
              borderRadius: 7,
              fontSize: 12,
              fontWeight: 700,
              color: colorVar,
              background: `color-mix(in srgb, ${colorVar} 14%, transparent)`,
            }}
          >
            {item.part_number}
          </span>
        ) : null}
      </div>
      <IonLabel style={{ marginBlock: 6 }}>
        <div
          style={{
            display: "flex",
            alignItems: "baseline",
            gap: 8,
            fontSize: 15,
            fontWeight: item.kind === "part" ? 600 : 500,
          }}
        >
          <span style={{ flex: 1, minWidth: 0 }}>{item.title}</span>
          {item.minutes !== undefined && (
            <span style={{ fontSize: 12, color: "var(--ion-color-medium)", flexShrink: 0 }}>
              {item.minutes} min
            </span>
          )}
        </div>
        {item.subtitle && (
          <div
            style={{
              paddingTop: 2,
              fontSize: 13,
              color: "var(--ion-color-medium)",
              whiteSpace: "normal",
            }}
          >
            {item.subtitle}
          </div>
        )}
        {item.note && (
          <div style={{ paddingTop: 3, fontSize: 14, color: "var(--ion-color-medium)" }}>
            {item.note}
          </div>
        )}
        {item.assignee && (
          <AssigneeLine
            name={item.assignee}
            highlight={isCurrentUser(item.assignee_publisher_id)}
          />
        )}
        {item.assistant && (
          <AssigneeLine
            prefix={`${item.assistant_label ?? "Assistant"}: `}
            name={item.assistant}
            muted
            highlight={isCurrentUser(item.assistant_publisher_id)}
          />
        )}
        {item.kind !== "song" && item.kind !== "info" && !item.assignee && (
          <AssigneeLine text="—" muted />
        )}
      </IonLabel>
      {message_action && (
        <IonButton
          slot="end"
          fill="clear"
          href={message_action.href}
          aria-label={message_action.label}
          onClick={(event) => event.stopPropagation()}
        >
          <IonIcon icon={chatboxOutline} style={{ fontSize: 24 }} />
        </IonButton>
      )}
    </IonItem>
  );
}
