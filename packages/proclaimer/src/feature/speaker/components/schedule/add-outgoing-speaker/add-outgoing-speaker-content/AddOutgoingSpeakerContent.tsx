import { useState } from "react";
import { IonButton, IonItem, IonList, IonNote, useIonAlert } from "@ionic/react";
import { usePermissions } from "@amodeo/proclaimer/feature/permission";
import { MeetingProgramLoading } from "@amodeo/proclaimer/feature/midweek-meeting";
import { Space } from "@amodeo/proclaimer/ui/components/layout/space/Space";
import { useAddOutgoingSpeaker } from "../../../../hooks/use-add-outgoing-speaker.ts";
import { CongregationSelect } from "../../shared/congregation-select/CongregationSelect.tsx";
import { PublisherSelectModal } from "../../shared/publisher-select-modal/PublisherSelectModal.tsx";
import { OutlineSelect } from "../../shared/outline-select/OutlineSelect.tsx";

export function AddOutgoingSpeakerContent({
  week_id,
  host_congregation_id,
}: {
  week_id: string;
  /** When set, edits the existing assignment hosted by this congregation. */
  host_congregation_id?: string;
}) {
  const permissions = usePermissions();
  const [speaker_modal_open, set_speaker_modal_open] = useState(false);
  const [presentAlert] = useIonAlert();
  const {
    selected_host_congregation_id,
    selected_speaker_id,
    selected_outline_id,
    own_congregation_id,
    host_congregation_options,
    speakers,
    outline_options,
    all_outlines,
    existing_assignment,
    is_loading,
    load_error,
    retry,
    is_saving,
    is_removing,
    error,
    can_save,
    handleSelectHost,
    handleSelectSpeaker,
    handleSelectOutline,
    rename_speaker,
    rename_congregation,
    save,
    remove,
  } = useAddOutgoingSpeaker({ week_id, host_congregation_id });

  const can_edit =
    permissions.has_speaker || permissions.has_congregation_admin || permissions.is_super_admin;

  const controls_disabled = is_loading || is_saving || is_removing || !can_edit;
  // Keep Save disabled while the selection isn't in the eligible options
  // (e.g. a speaker booked elsewhere this week).
  const speaker_ready =
    !selected_speaker_id || speakers.some((publisher) => publisher.id === selected_speaker_id);

  function handle_remove() {
    if (!existing_assignment || is_removing) return;
    void presentAlert({
      header: "Remove Assignment",
      message: "Remove this outgoing speaker assignment for the week?",
      buttons: [
        { text: "Cancel", role: "cancel" },
        { text: "Remove", role: "destructive", handler: () => void remove() },
      ],
    });
  }

  if (!can_edit) {
    return <IonNote>You don&apos;t have permission to edit this assignment.</IonNote>;
  }

  if (load_error) {
    return (
      <div style={{ padding: "40px 24px", textAlign: "center" }}>
        <IonNote color="danger">Failed to load assignment data.</IonNote>
        <div>
          <IonButton fill="clear" size="small" onClick={retry}>
            Try Again
          </IonButton>
        </div>
      </div>
    );
  }

  if (is_loading) {
    return <MeetingProgramLoading />;
  }

  return (
    <>
      <IonList inset>
        <CongregationSelect
          congregations={host_congregation_options}
          selected_id={selected_host_congregation_id ?? undefined}
          pinned_id={own_congregation_id}
          owner_id={own_congregation_id}
          label="Host Congregation"
          disabled={controls_disabled}
          on_select={handleSelectHost}
          on_rename_congregation={rename_congregation}
        />
        <PublisherSelectModal
          publishers={speakers}
          selected_id={selected_speaker_id ?? undefined}
          label="Speaker"
          disabled={controls_disabled || !selected_host_congregation_id}
          is_open={speaker_modal_open}
          on_open_change={set_speaker_modal_open}
          on_select={handleSelectSpeaker}
          on_update_speaker_name={rename_speaker}
          own_congregation_id={own_congregation_id}
        />
        <OutlineSelect
          options={outline_options}
          all_outlines={all_outlines}
          speaker_id={selected_speaker_id ?? undefined}
          selected_id={selected_outline_id ?? undefined}
          disabled={controls_disabled || !selected_speaker_id}
          can_edit_outlines={can_edit}
          on_select={handleSelectOutline}
        />
      </IonList>

      <div className="ion-padding">
        <IonButton
          expand="block"
          disabled={controls_disabled || !can_save || !speaker_ready}
          onClick={() => void save()}
        >
          {is_saving ? "Saving…" : existing_assignment ? "Update" : "Save"}
        </IonButton>
        {existing_assignment ? (
          <>
            <Space />
            <IonButton
              expand="block"
              fill="outline"
              color="danger"
              disabled={controls_disabled}
              onClick={handle_remove}
            >
              {is_removing ? "Removing…" : "Remove"}
            </IonButton>
          </>
        ) : null}
      </div>
      {error ? (
        <IonList inset>
          <IonItem lines="none">
            <IonNote color="danger">{error}</IonNote>
          </IonItem>
        </IonList>
      ) : null}
    </>
  );
}
