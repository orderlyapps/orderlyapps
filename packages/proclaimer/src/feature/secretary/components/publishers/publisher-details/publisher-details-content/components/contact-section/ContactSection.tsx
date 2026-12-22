import { Fragment, useState } from "react";
import { IonButton, IonIcon, IonItem, IonList, IonNote, IonToast, useIonAlert } from "@ionic/react";
import { useLiveQuery } from "@tanstack/react-db";
import {
  addOutline,
  callOutline,
  chatbubbleOutline,
  copyOutline,
  mailOutline,
  mapOutline,
  navigateOutline,
} from "ionicons/icons";
import { suburbCollection, streetCollection } from "@amodeo/proclaimer/feature/territory";
import {
  AddressAddModal,
  EmailAddModal,
  EmergencyContactModal,
  PhoneAddModal,
  toAddressValue,
  formatDisplayValue,
  type Address,
  type Email,
  type EmergencyContact,
  type Phone,
  type PublisherLocal,
} from "@amodeo/proclaimer/feature/publisher-local";
import { MapShareActionSheet } from "@amodeo/proclaimer/ui/components/display/map-share-action-sheet/MapShareActionSheet";
import { SectionHeader } from "../section-header/SectionHeader.tsx";
import { ContactItem, type ContactAction } from "../contact-item/ContactItem.tsx";
import { DetailItem } from "../detail-item/DetailItem.tsx";

type PhoneEntry = NonNullable<Phone>[number];
type EmailEntry = NonNullable<Email>[number];
type AddressEntry = NonNullable<Address>[number];
type EmergencyContactEntry = NonNullable<EmergencyContact>[number];

type ContactKind = "phone" | "email" | "address";

type EditingTarget =
  | { kind: "phone"; entry: PhoneEntry | null }
  | { kind: "email"; entry: EmailEntry | null }
  | { kind: "address"; entry: AddressEntry | null }
  | { kind: "emergency_contact"; entry: EmergencyContactEntry | null };

const openUri = (uri: string) => {
  window.location.href = uri;
};

const openExternalUrl = (url: string) => {
  window.open(url, "_blank", "noopener,noreferrer");
};

const copyToClipboard = (value: string) => {
  void navigator.clipboard?.writeText(value);
};

function phoneActions(number: string, copy: (value: string) => void): ContactAction[] {
  const sanitized = number.replace(/[^\d+*#]/g, "");
  const buttons: ContactAction[] = [];
  if (sanitized.length > 0) {
    buttons.push(
      { text: "Call", icon: callOutline, handler: () => openUri(`tel:${sanitized}`) },
      { text: "Message", icon: chatbubbleOutline, handler: () => openUri(`sms:${sanitized}`) },
    );
  }
  buttons.push({ text: "Copy Number", icon: copyOutline, handler: () => copy(number) });
  return buttons;
}

function emailActions(address: string, copy: (value: string) => void): ContactAction[] {
  return [
    {
      text: "Email",
      icon: mailOutline,
      handler: () => openUri(`mailto:${encodeURIComponent(address)}`),
    },
    { text: "Copy Address", icon: copyOutline, handler: () => copy(address) },
  ];
}

interface Props {
  publisher_id: string;
  local: PublisherLocal | undefined;
  can_edit: boolean;
}

export function ContactSection({ publisher_id, local, can_edit }: Props) {
  const { data: suburbs } = useLiveQuery((q) => q.from({ s: suburbCollection }));
  const { data: streets } = useLiveQuery((q) => q.from({ st: streetCollection }));
  const suburb_list = suburbs ?? [];
  const street_list = streets ?? [];

  const [editing, set_editing] = useState<EditingTarget | null>(null);
  const [share_coords, set_share_coords] = useState<{ lat: number; lng: number } | null>(null);
  const [show_copied_toast, set_show_copied_toast] = useState(false);
  const [presentAlert] = useIonAlert();

  const copyDetail = (value: string) => {
    copyToClipboard(value);
    set_show_copied_toast(true);
  };

  const phones = local?.phone ?? [];
  const emails = local?.email ?? [];
  const addresses = local?.address ?? [];
  const emergency_contacts = local?.emergency_contact ?? [];

  const has_contact_details = phones.length + emails.length + addresses.length > 0;
  const show_contact_section = has_contact_details || can_edit;
  const show_emergency_section = emergency_contacts.length > 0 || can_edit;

  const open_edit = (target: EditingTarget) => set_editing(target);
  const close_edit = () => set_editing(null);

  const presentAddContactAlert = () => {
    void presentAlert({
      header: "Add Contact Detail",
      inputs: [
        { name: "phone", type: "radio", label: "Phone Number", value: "phone", checked: true },
        { name: "email", type: "radio", label: "Email Address", value: "email" },
        { name: "address", type: "radio", label: "Address", value: "address" },
      ],
      buttons: [
        { text: "Cancel", role: "cancel" },
        {
          text: "Add",
          role: "confirm",
          handler: (data: { values?: string[] }) => {
            const kind = data.values?.[0] as ContactKind | undefined;
            if (kind) {
              open_edit({ kind, entry: null } as EditingTarget);
            }
          },
        },
      ],
    });
  };

  const addressActions = (entry: AddressEntry, formatted: string): ContactAction[] => {
    const buttons: ContactAction[] = [];
    const coordinates = entry.coordinates;
    const destination =
      coordinates && coordinates.length >= 2
        ? `${coordinates[1]},${coordinates[0]}`
        : formatted === "-"
          ? ""
          : formatted;
    if (destination) {
      buttons.push({
        text: "Navigate",
        icon: navigateOutline,
        handler: () =>
          openExternalUrl(
            `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`,
          ),
      });
    }
    if (formatted !== "-") {
      buttons.push({
        text: "Copy Address",
        icon: copyOutline,
        handler: () => copyDetail(formatted),
      });
    }
    if (coordinates && coordinates.length >= 2) {
      buttons.push({
        text: "Share Location",
        icon: mapOutline,
        handler: () => set_share_coords({ lat: coordinates[1], lng: coordinates[0] }),
      });
    }
    return buttons;
  };

  const edit_for = (
    kind: ContactKind,
    entry: PhoneEntry | EmailEntry | AddressEntry,
  ): (() => void) | undefined =>
    can_edit ? () => open_edit({ kind, entry } as EditingTarget) : undefined;

  const add_button = (on_click: () => void, label: string) => (
    <IonButton fill="clear" size="small" aria-label={label} onClick={on_click}>
      <IonIcon slot="icon-only" icon={addOutline} color="primary" />
    </IonButton>
  );

  return (
    <>
      {local == null && !can_edit && (
        <div className="ion-padding" style={{ textAlign: "center" }}>
          <IonNote color="medium">No contact details stored on this device.</IonNote>
        </div>
      )}
      {show_contact_section && (
        <div>
          <SectionHeader
            title="Contact"
            action={can_edit ? add_button(presentAddContactAlert, "Add contact detail") : undefined}
          />
          <IonList>
            {phones.map((phone) => (
              <ContactItem
                key={`phone-${phone.id}`}
                label={phone.label ? `${phone.label} Phone` : "Phone"}
                value={phone.number}
                actions={phoneActions(phone.number, copyDetail)}
                on_edit={edit_for("phone", phone)}
              />
            ))}
            {emails.map((email) => (
              <ContactItem
                key={`email-${email.id}`}
                label={email.label ? `${email.label} Email` : "Email"}
                value={email.address}
                actions={emailActions(email.address, copyDetail)}
                on_edit={edit_for("email", email)}
              />
            ))}
            {addresses.map((address) => {
              const formatted = formatDisplayValue(address, suburb_list, street_list) || "-";
              return (
                <ContactItem
                  key={`address-${address.id}`}
                  label={address.label ? `${address.label} Address` : "Address"}
                  value={formatted}
                  actions={addressActions(address, formatted)}
                  on_edit={edit_for("address", address)}
                />
              );
            })}
            {!has_contact_details && (
              <IonItem lines="none">
                <IonNote color="medium">No contact details stored on this device.</IonNote>
              </IonItem>
            )}
          </IonList>
        </div>
      )}
      {show_emergency_section && (
        <div>
          <SectionHeader
            title="Emergency Contacts"
            action={
              can_edit
                ? add_button(
                    () => open_edit({ kind: "emergency_contact", entry: null }),
                    "Add emergency contact",
                  )
                : undefined
            }
          />
          <IonList>
            {emergency_contacts.map((contact) => {
              const name =
                `${contact.first_name} ${contact.last_name}`.trim() || "Emergency Contact";
              const open_contact_edit = can_edit
                ? () => open_edit({ kind: "emergency_contact", entry: contact })
                : undefined;
              return (
                <Fragment key={contact.id}>
                  <DetailItem
                    label={`Emergency Contact${contact.relationship ? ` — ${contact.relationship}` : ""}`}
                    value={name}
                    on_edit={open_contact_edit}
                  />
                  {(contact.phone ?? []).map((phone) => (
                    <ContactItem
                      key={`ec-phone-${phone.id}`}
                      label={phone.label ? `${phone.label} Phone` : "Phone"}
                      value={phone.number}
                      actions={phoneActions(phone.number, copyDetail)}
                      on_edit={open_contact_edit}
                    />
                  ))}
                  {(contact.email ?? []).map((email) => (
                    <ContactItem
                      key={`ec-email-${email.id}`}
                      label={email.label ? `${email.label} Email` : "Email"}
                      value={email.address}
                      actions={emailActions(email.address, copyDetail)}
                      on_edit={open_contact_edit}
                    />
                  ))}
                  {(contact.address ?? []).map((address) => {
                    const formatted = formatDisplayValue(address, suburb_list, street_list) || "-";
                    return (
                      <ContactItem
                        key={`ec-address-${address.id}`}
                        label={address.label ? `${address.label} Address` : "Address"}
                        value={formatted}
                        actions={addressActions(address, formatted)}
                        on_edit={open_contact_edit}
                      />
                    );
                  })}
                </Fragment>
              );
            })}
            {emergency_contacts.length === 0 && (
              <IonItem lines="none">
                <IonNote color="medium">No emergency contacts</IonNote>
              </IonItem>
            )}
          </IonList>
        </div>
      )}
      <PhoneAddModal
        is_open={editing?.kind === "phone"}
        on_dismiss={close_edit}
        publisher_id={publisher_id}
        entry={editing?.kind === "phone" ? editing.entry : null}
      />
      <EmailAddModal
        is_open={editing?.kind === "email"}
        on_dismiss={close_edit}
        publisher_id={publisher_id}
        entry={editing?.kind === "email" ? editing.entry : null}
      />
      <AddressAddModal
        is_open={editing?.kind === "address"}
        on_dismiss={close_edit}
        publisher_id={publisher_id}
        entry={editing?.kind === "address" ? editing.entry : null}
        address_value={
          editing?.kind === "address" && editing.entry
            ? toAddressValue(editing.entry, suburb_list, street_list)
            : undefined
        }
      />
      <EmergencyContactModal
        is_open={editing?.kind === "emergency_contact"}
        on_dismiss={close_edit}
        publisher_id={publisher_id}
        contact={editing?.kind === "emergency_contact" ? editing.entry : null}
      />
      <MapShareActionSheet
        lat={share_coords?.lat ?? 0}
        lng={share_coords?.lng ?? 0}
        is_open={share_coords !== null}
        on_dismiss={() => set_share_coords(null)}
      />
      <IonToast
        isOpen={show_copied_toast}
        message="Copied to clipboard"
        position="bottom"
        duration={2000}
        onDidDismiss={() => set_show_copied_toast(false)}
      />
    </>
  );
}
