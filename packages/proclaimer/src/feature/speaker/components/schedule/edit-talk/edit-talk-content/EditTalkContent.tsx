import { useState } from "react";
import { IonButton, IonItem, IonList, IonNote, useIonAlert } from "@ionic/react";
import { usePermissions } from "@amodeo/proclaimer/feature/permission";
import { MeetingProgramLoading } from "@amodeo/proclaimer/feature/midweek-meeting";
import { Space } from "@amodeo/proclaimer/ui/components/layout/space/Space";
import { useEditTalk } from "../../../../hooks/use-edit-talk.ts";
import { CongregationSelect } from "../../shared/congregation-select/CongregationSelect.tsx";
import { PublisherSelectModal } from "../../shared/publisher-select-modal/PublisherSelectModal.tsx";
import { OutlineSelect } from "../../shared/outline-select/OutlineSelect.tsx";

type EditTalkContentProps = {
  week_id: string;
};

export function EditTalkContent({ week_id }: EditTalkContentProps) {
  const permissions = usePermissions();
  const [speaker_modal_open, set_speaker_modal_open] = useState(false);
  const [presentAlert] = useIonAlert();
  const {
    assignment,
    selection,
    own_congregation_id,
    congregation_options,
    speakers,
    outline_options,
    all_outlines,
    is_loading,
    load_error,
    retry,
    is_saving,
    is_removing,
    error,
    can_save,
    handleSelectCongregation,
    handleSelectSpeaker,
    handleSelectOutline,
    add_speaker,
    rename_speaker,
    rename_congregation,
    save,
    remove,
  } = useEditTalk({ week_id });

  const can_edit =
    permissions.has_speaker || permissions.has_congregation_admin || permissions.is_super_admin;

  const controls_disabled = is_loading || is_saving || is_removing || !can_edit;
  // A just-added speaker takes a moment to appear in the live-query-backed
  // options; keep Save disabled until the selection is actually eligible.
  const speaker_ready =
    !selection.speaker_id || speakers.some((publisher) => publisher.id === selection.speaker_id);

  function handle_remove() {
    if (!assignment || is_removing) return;
    void presentAlert({
      header: "Remove Assignment",
      message: "Remove this public talk assignment for the week?",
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
          congregations={congregation_options}
          selected_id={selection.congregation_id}
          pinned_id={own_congregation_id}
          owner_id={own_congregation_id}
          label="Congregation"
          disabled={controls_disabled}
          on_select={handleSelectCongregation}
          on_rename_congregation={rename_congregation}
        />
        <PublisherSelectModal
          publishers={speakers}
          selected_id={selection.speaker_id}
          label="Speaker"
          disabled={controls_disabled || !selection.congregation_id}
          is_open={speaker_modal_open}
          on_open_change={set_speaker_modal_open}
          on_select={handleSelectSpeaker}
          on_add_speaker={
            selection.congregation_id && selection.congregation_id !== own_congregation_id
              ? add_speaker
              : undefined
          }
          on_update_speaker_name={rename_speaker}
          own_congregation_id={own_congregation_id}
        />
        <OutlineSelect
          options={outline_options}
          all_outlines={all_outlines}
          speaker_id={selection.speaker_id}
          selected_id={selection.outline_id}
          disabled={controls_disabled || !selection.speaker_id}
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
          {is_saving ? "Saving…" : assignment ? "Update" : "Save"}
        </IonButton>
        {assignment ? (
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
