import { useEffect, useMemo, useState } from "react";
import { useLiveQuery, eq } from "@tanstack/react-db";
import { useIonToast } from "@ionic/react";
import {
  congregationCollection,
  useStoredCongregation,
  type Congregation,
} from "@amodeo/proclaimer/feature/congregation";
import { publisherCollection, type Publisher } from "@amodeo/proclaimer/feature/publisher";
import { outlineCollection } from "../collections/outline.ts";
import { speakerAssignmentCollection } from "../collections/speaker-assignment.ts";
import { speakerOutlineCollection } from "../collections/speaker-outline.ts";
import { makeCompositeKey } from "@amodeo/proclaimer/database/util/composite-key";
import {
  outgoingHostCongregations,
  talkSpeakers,
  talkOutlineOptions,
  assignedSpeakerIdsThisWeek,
  type SelectOption,
} from "../utils/speaker-assignment-options.ts";
import type { Outline } from "../schemas/outline.ts";
import type { SpeakerAssignment } from "../schemas/speaker-assignment.ts";
import type { SpeakerOutline } from "../schemas/speaker-outline.ts";

interface UseAddOutgoingSpeakerProps {
  week_id: string;
  /** When set, the hook edits the existing assignment hosted by this congregation. */
  host_congregation_id?: string;
}

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "23505"
  );
}

export function useAddOutgoingSpeaker({
  week_id,
  host_congregation_id,
}: UseAddOutgoingSpeakerProps) {
  const [presentToast] = useIonToast();
  const own_congregation_id = useStoredCongregation()?.id ?? "";
  // A host id equal to the user's own congregation would collide with the
  // public talk row; treat it as no host so the public talk is never edited
  // through this hook.
  const editing_host_id =
    host_congregation_id && host_congregation_id !== own_congregation_id
      ? host_congregation_id
      : undefined;

  const {
    data: all_congregations,
    isLoading: is_congregations_loading,
    isError: is_congregations_error,
  } = useLiveQuery((q) => q.from({ c: congregationCollection }).orderBy(({ c }) => c.name));

  const {
    data: all_publishers,
    isLoading: is_publishers_loading,
    isError: is_publishers_error,
  } = useLiveQuery((q) => q.from({ p: publisherCollection }).orderBy(({ p }) => p.last_name));

  const {
    data: all_outlines,
    isLoading: is_outlines_loading,
    isError: is_outlines_error,
  } = useLiveQuery((q) => q.from({ o: outlineCollection }).orderBy(({ o }) => o.id));

  const {
    data: all_speaker_outlines,
    isLoading: is_speaker_outlines_loading,
    isError: is_speaker_outlines_error,
  } = useLiveQuery((q) => q.from({ so: speakerOutlineCollection }));

  const {
    data: week_assignments,
    isLoading: is_assignments_loading,
    isError: is_assignments_error,
  } = useLiveQuery(
    (q) => q.from({ sa: speakerAssignmentCollection }).where(({ sa }) => eq(sa.week_id, week_id)),
    [week_id],
  );

  const congregations = (all_congregations as Congregation[] | undefined) ?? [];
  const publishers = (all_publishers as Publisher[] | undefined) ?? [];
  const outlines = (all_outlines as Outline[] | undefined) ?? [];
  const speaker_outlines = (all_speaker_outlines as SpeakerOutline[] | undefined) ?? [];
  const assignments = (week_assignments as SpeakerAssignment[] | undefined) ?? [];

  const [selected_host_congregation_id, set_selected_host_congregation_id] = useState<
    string | null
  >(null);
  const [selected_speaker_id, set_selected_speaker_id] = useState<string | null>(null);
  const [selected_outline_id, set_selected_outline_id] = useState<string | null>(null);
  const [initialized_key, set_initialized_key] = useState<string | null>(null);
  const [is_saving, set_is_saving] = useState(false);
  const [is_removing, set_is_removing] = useState(false);
  const [error, set_error] = useState<string | null>(null);

  const is_loading =
    is_congregations_loading ||
    is_publishers_loading ||
    is_outlines_loading ||
    is_speaker_outlines_loading ||
    is_assignments_loading;

  const load_error =
    is_congregations_error ||
    is_publishers_error ||
    is_outlines_error ||
    is_speaker_outlines_error ||
    is_assignments_error;

  function retry() {
    void congregationCollection.utils.refetch();
    void publisherCollection.utils.refetch();
    void outlineCollection.utils.refetch();
    void speakerOutlineCollection.utils.refetch();
    void speakerAssignmentCollection.utils.refetch();
  }

  const host_congregation_options = useMemo(
    () => outgoingHostCongregations(congregations, own_congregation_id),
    [congregations, own_congregation_id],
  );

  // Speakers already assigned this week (excluding the row being edited) are
  // ineligible to give another talk.
  const assigned_speaker_ids = useMemo(
    () => assignedSpeakerIdsThisWeek(assignments, week_id, editing_host_id),
    [assignments, week_id, editing_host_id],
  );

  const speakers = useMemo(
    () =>
      talkSpeakers(publishers, own_congregation_id, own_congregation_id).filter(
        (p) => !assigned_speaker_ids.has(p.id ?? ""),
      ),
    [publishers, own_congregation_id, assigned_speaker_ids],
  );

  const outline_options: SelectOption[] = talkOutlineOptions(
    speaker_outlines,
    outlines,
    selected_speaker_id ?? undefined,
  );

  const existing_assignment = editing_host_id
    ? assignments.find((a) => a.congregation_id === editing_host_id)
    : undefined;

  const init_key = `${week_id}:${own_congregation_id}:${editing_host_id ?? ""}:${
    existing_assignment?.speaker_id ?? ""
  }:${existing_assignment?.outline_id ?? ""}`;

  // Initialize the selection from the existing assignment when editing. The
  // host is only preselected when it is still an eligible option (e.g. the
  // congregation wasn't deleted).
  useEffect(() => {
    if (initialized_key === init_key || is_loading || !editing_host_id) return;
    const host_is_option = host_congregation_options.some((c) => c.id === editing_host_id);
    set_selected_host_congregation_id(host_is_option ? editing_host_id : null);
    set_selected_speaker_id(existing_assignment?.speaker_id ?? null);
    set_selected_outline_id(existing_assignment?.outline_id ?? null);
    set_initialized_key(init_key);
  }, [
    initialized_key,
    init_key,
    is_loading,
    editing_host_id,
    existing_assignment,
    host_congregation_options,
  ]);

  const can_save = !!selected_host_congregation_id && !!selected_speaker_id;

  function handleSelectHost(congregation_id: string) {
    // Outgoing speakers always come from the user's own congregation, so the
    // speaker/outline selection stays valid when the host changes.
    set_selected_host_congregation_id(congregation_id);
    set_error(null);
  }

  function handleSelectSpeaker(speaker_id: string) {
    set_selected_speaker_id(speaker_id);
    set_selected_outline_id(null);
    set_error(null);
  }

  function handleSelectOutline(outline_id: string | undefined) {
    set_selected_outline_id(outline_id ?? null);
    set_error(null);
  }

  async function rename_speaker(publisher_id: string, first_name: string, last_name: string) {
    const tx = publisherCollection.update(publisher_id, (draft) => {
      draft.first_name = first_name;
      draft.last_name = last_name;
    });
    await tx.isPersisted.promise;
  }

  async function rename_congregation(congregation_id: string, name: string) {
    const tx = congregationCollection.update(congregation_id, (draft) => {
      draft.name = name;
    });
    await tx.isPersisted.promise;
  }

  async function save() {
    if (!can_save || !selected_host_congregation_id || !selected_speaker_id || is_saving) {
      return;
    }
    set_is_saving(true);
    set_error(null);
    const outline_id = selected_outline_id ?? null;
    try {
      const target_host = selected_host_congregation_id;
      const target_key = makeCompositeKey(week_id, target_host);
      const speaker_id = selected_speaker_id;

      if (editing_host_id && editing_host_id !== target_host && existing_assignment) {
        // The collection key includes congregation_id, so moving the host
        // requires deleting the old row and inserting a new one.
        const source = existing_assignment;
        const target_exists = assignments.some((a) => a.congregation_id === target_host);
        if (target_exists) {
          set_error("That congregation already has a speaker assigned this week.");
          return;
        }
        await speakerAssignmentCollection.delete(makeCompositeKey(week_id, editing_host_id))
          .isPersisted.promise;
        try {
          const move_tx = speakerAssignmentCollection.insert({
            week_id,
            congregation_id: target_host,
            speaker_id,
            outline_id,
          });
          await move_tx.isPersisted.promise;
        } catch (move_error) {
          // Best-effort restore so a failed move doesn't lose the assignment.
          await speakerAssignmentCollection
            .insert({
              week_id: source.week_id,
              congregation_id: source.congregation_id,
              speaker_id: source.speaker_id,
              outline_id: source.outline_id ?? null,
            })
            .isPersisted.promise.catch(() => {});
          throw move_error;
        }
      } else {
        const existing = assignments.find((a) => a.congregation_id === target_host);
        const tx = existing
          ? speakerAssignmentCollection.update(target_key, (draft) => {
              draft.speaker_id = speaker_id;
              draft.outline_id = outline_id;
            })
          : speakerAssignmentCollection.insert({
              week_id,
              congregation_id: target_host,
              speaker_id,
              outline_id,
            });
        await tx.isPersisted.promise;
      }

      void presentToast({ message: "Outgoing speaker assignment saved.", duration: 1500 });
    } catch (save_error) {
      set_error(
        isUniqueViolation(save_error)
          ? "This speaker or congregation already has an assignment this week."
          : "Failed to save the speaker assignment",
      );
    } finally {
      set_is_saving(false);
    }
  }

  async function remove() {
    if (!editing_host_id || is_removing) return;
    set_is_removing(true);
    set_error(null);
    try {
      const tx = speakerAssignmentCollection.delete(makeCompositeKey(week_id, editing_host_id));
      await tx.isPersisted.promise;
      void presentToast({ message: "Assignment removed.", duration: 1500 });
    } catch {
      set_error("Failed to remove the assignment");
    } finally {
      set_is_removing(false);
    }
  }

  return {
    selected_host_congregation_id,
    selected_speaker_id,
    selected_outline_id,
    own_congregation_id,
    host_congregation_options,
    speakers,
    outline_options,
    all_outlines: outlines,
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
  };
}
