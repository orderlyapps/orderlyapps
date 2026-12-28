import { useEffect, useMemo, useState } from "react";
import { useLiveQuery, and, eq } from "@tanstack/react-db";
import { useIonToast } from "@ionic/react";
import { speakerAssignmentCollection } from "../collections/speaker-assignment.ts";
import { publisherCollection, type Publisher } from "@amodeo/proclaimer/feature/publisher";
import { outlineCollection } from "../collections/outline.ts";
import { speakerOutlineCollection } from "../collections/speaker-outline.ts";
import {
  congregationCollection,
  useStoredCongregation,
  type Congregation,
} from "@amodeo/proclaimer/feature/congregation";
import { makeCompositeKey } from "@amodeo/proclaimer/database/util/composite-key";
import {
  speakerCongregations,
  talkSpeakers,
  talkOutlineOptions,
  type SelectOption,
} from "../utils/speaker-assignment-options.ts";
import type { SpeakerAssignment } from "../schemas/speaker-assignment.ts";
import type { Outline } from "../schemas/outline.ts";
import type { SpeakerOutline } from "../schemas/speaker-outline.ts";

interface UseEditTalkProps {
  week_id: string;
}

interface TalkSelection {
  congregation_id?: string;
  speaker_id?: string;
  outline_id?: string;
}

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "23505"
  );
}

export function useEditTalk({ week_id }: UseEditTalkProps) {
  const [presentToast] = useIonToast();
  const congregation = useStoredCongregation();
  const own_congregation_id = congregation?.id ?? "";

  const {
    data: assignment_rows,
    isLoading: is_assignment_loading,
    isError: is_assignment_error,
  } = useLiveQuery(
    (q) =>
      q
        .from({ sa: speakerAssignmentCollection })
        .where(({ sa }) =>
          and(eq(sa.week_id, week_id), eq(sa.congregation_id, own_congregation_id)),
        ),
    [week_id, own_congregation_id],
  );

  const {
    data: all_publishers,
    isLoading: is_publishers_loading,
    isError: is_publishers_error,
  } = useLiveQuery((q) => q.from({ p: publisherCollection }).orderBy(({ p }) => p.last_name));

  const {
    data: all_congregations,
    isLoading: is_congregations_loading,
    isError: is_congregations_error,
  } = useLiveQuery((q) => q.from({ c: congregationCollection }).orderBy(({ c }) => c.name));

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

  const assignment = (assignment_rows as SpeakerAssignment[] | undefined)?.[0];
  const publishers = (all_publishers as Publisher[] | undefined) ?? [];
  const congregations = (all_congregations as Congregation[] | undefined) ?? [];
  const outlines = (all_outlines as Outline[] | undefined) ?? [];
  const speaker_outlines = (all_speaker_outlines as SpeakerOutline[] | undefined) ?? [];

  const [selection, set_selection] = useState<TalkSelection>({});
  const [initialized_key, set_initialized_key] = useState<string | null>(null);
  const [is_saving, set_is_saving] = useState(false);
  const [is_removing, set_is_removing] = useState(false);
  const [error, set_error] = useState<string | null>(null);

  const congregation_options = useMemo(
    () => speakerCongregations(congregations, own_congregation_id),
    [congregations, own_congregation_id],
  );

  const is_loading =
    is_assignment_loading ||
    is_publishers_loading ||
    is_congregations_loading ||
    is_outlines_loading ||
    is_speaker_outlines_loading;

  const load_error =
    is_assignment_error ||
    is_publishers_error ||
    is_congregations_error ||
    is_outlines_error ||
    is_speaker_outlines_error;

  function retry() {
    void speakerAssignmentCollection.utils.refetch();
    void publisherCollection.utils.refetch();
    void congregationCollection.utils.refetch();
    void outlineCollection.utils.refetch();
    void speakerOutlineCollection.utils.refetch();
  }

  const init_key = `${week_id}:${own_congregation_id}:${assignment?.speaker_id ?? ""}:${
    assignment?.outline_id ?? ""
  }`;

  useEffect(() => {
    if (
      initialized_key === init_key ||
      is_loading ||
      !own_congregation_id ||
      all_publishers === undefined ||
      all_congregations === undefined
    ) {
      return;
    }

    const speaker = publishers.find((p) => p.id === assignment?.speaker_id);
    const speaker_congregation_id = speaker?.congregation_id;
    const valid_congregation_ids = new Set(congregation_options.map((c) => c.id));
    const congregation_id =
      speaker_congregation_id && valid_congregation_ids.has(speaker_congregation_id)
        ? speaker_congregation_id
        : own_congregation_id;

    set_selection({
      congregation_id,
      speaker_id: assignment?.speaker_id,
      outline_id: assignment?.outline_id ?? undefined,
    });
    set_initialized_key(init_key);
  }, [
    initialized_key,
    init_key,
    is_loading,
    own_congregation_id,
    assignment,
    all_publishers,
    all_congregations,
    publishers,
    congregation_options,
  ]);

  const speakers = useMemo(
    () => talkSpeakers(publishers, selection.congregation_id ?? "", own_congregation_id),
    [publishers, selection.congregation_id, own_congregation_id],
  );

  const outline_options: SelectOption[] = talkOutlineOptions(
    speaker_outlines,
    outlines,
    selection.speaker_id,
  );

  const can_save = !!selection.congregation_id && !!selection.speaker_id;

  function handleSelectCongregation(congregation_id: string) {
    set_selection({ congregation_id });
    set_error(null);
  }

  function handleSelectSpeaker(speaker_id: string) {
    set_selection((prev) => ({ ...prev, speaker_id, outline_id: undefined }));
    set_error(null);
  }

  function handleSelectOutline(outline_id: string | undefined) {
    set_selection((prev) => ({ ...prev, outline_id }));
    set_error(null);
  }

  async function add_speaker(first_name: string, last_name: string) {
    const host_congregation_id = selection.congregation_id;
    if (!host_congregation_id) {
      throw new Error("Select a congregation before adding a speaker");
    }
    const id = crypto.randomUUID();
    const tx = publisherCollection.insert({
      id,
      first_name: first_name,
      middle_name: null,
      last_name: last_name,
      display_name: null,
      congregation_id: host_congregation_id,
      standing: "publisher",
      type: "speaker",
      gender: "male",
    });
    await tx.isPersisted.promise;
    handleSelectSpeaker(id);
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
    if (!can_save || !own_congregation_id || is_saving) return;
    set_is_saving(true);
    set_error(null);
    try {
      const key = makeCompositeKey(week_id, own_congregation_id);
      const outline_id = selection.outline_id ?? null;
      const tx = assignment
        ? speakerAssignmentCollection.update(key, (draft) => {
            draft.speaker_id = selection.speaker_id!;
            draft.outline_id = outline_id;
          })
        : speakerAssignmentCollection.insert({
            week_id,
            congregation_id: own_congregation_id,
            speaker_id: selection.speaker_id!,
            outline_id,
          });
      await tx.isPersisted.promise;
      void presentToast({ message: "Public talk assignment saved.", duration: 1500 });
    } catch (save_error) {
      set_error(
        isUniqueViolation(save_error)
          ? "This assignment conflicts with an existing one. Please try again."
          : "Failed to save the public talk assignment",
      );
    } finally {
      set_is_saving(false);
    }
  }

  async function remove() {
    if (!assignment || !own_congregation_id || is_removing) return;
    set_is_removing(true);
    set_error(null);
    try {
      const tx = speakerAssignmentCollection.delete(makeCompositeKey(week_id, own_congregation_id));
      await tx.isPersisted.promise;
      void presentToast({ message: "Assignment removed.", duration: 1500 });
    } catch {
      set_error("Failed to remove the assignment");
    } finally {
      set_is_removing(false);
    }
  }

  return {
    assignment,
    selection,
    own_congregation_id,
    congregation_options,
    speakers,
    outline_options,
    all_outlines: outlines,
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
  };
}
