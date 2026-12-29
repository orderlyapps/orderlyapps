import { useState } from "react";
import { localStorageKeyWithVariant } from "@amodeo/proclaimer/util/localStorageKeys";
import type { ParticipationType } from "../../utils/participation-type-map.ts";
import { participationTypeMap } from "../../utils/participation-type-map.ts";

export type GenderFilter = "all" | "male" | "female" | "match";
export type MidweekSortBy = "same_type" | "any";

export interface PublisherSelectorSettings {
  gender: GenderFilter;
  stat_participation_types: ParticipationType[];
  sort_by: MidweekSortBy;
}

export const genderFilteredTypes: ParticipationType[] = ["apply", "assistant"];

export function usesGenderFilter(participation_type: ParticipationType): boolean {
  return genderFilteredTypes.includes(participation_type);
}

const genderFilterValues: GenderFilter[] = ["all", "male", "female", "match"];
const sortByValues = new Set<string>(["same_type", "any"]);
const participationTypeValues = new Set<string>(Object.values(participationTypeMap));
const defaultStatParticipationTypes = [
  ...new Set(Object.values(participationTypeMap)),
] as ParticipationType[];

function defaultSettings(participation_type: ParticipationType): PublisherSelectorSettings {
  return {
    gender: participation_type === "assistant" ? "match" : "all",
    stat_participation_types: [...defaultStatParticipationTypes],
    sort_by: "any",
  };
}

function readStoredSettings(participation_type: ParticipationType): PublisherSelectorSettings {
  const defaults = defaultSettings(participation_type);
  const key = localStorageKeyWithVariant("midweekSelectorSettings", participation_type);
  const stored = localStorage.getItem(key);
  if (!stored) return defaults;
  try {
    const parsed: unknown = JSON.parse(stored);
    if (typeof parsed !== "object" || parsed === null) return defaults;
    const p = parsed as Record<string, unknown>;
    return {
      gender: genderFilterValues.includes(p.gender as GenderFilter)
        ? (p.gender as GenderFilter)
        : defaults.gender,
      stat_participation_types:
        Array.isArray(p.stat_participation_types) &&
        p.stat_participation_types.every((t) => participationTypeValues.has(t as string))
          ? (p.stat_participation_types as ParticipationType[])
          : defaults.stat_participation_types,
      sort_by:
        typeof p.sort_by === "string" && sortByValues.has(p.sort_by)
          ? (p.sort_by as MidweekSortBy)
          : defaults.sort_by,
    };
  } catch {
    return defaults;
  }
}

export function useSelectorSettings(participation_type: ParticipationType | null) {
  const [state, set_state] = useState<{
    type: ParticipationType | null;
    settings: PublisherSelectorSettings;
  }>(() => ({
    type: participation_type,
    settings: participation_type
      ? readStoredSettings(participation_type)
      : defaultSettings("prayer"),
  }));

  if (state.type !== participation_type) {
    set_state({
      type: participation_type,
      settings: participation_type
        ? readStoredSettings(participation_type)
        : defaultSettings("prayer"),
    });
  }

  function setSettings(patch: Partial<PublisherSelectorSettings>) {
    if (!participation_type) return;
    const next = { ...state.settings, ...patch };
    const key = localStorageKeyWithVariant("midweekSelectorSettings", participation_type);
    localStorage.setItem(key, JSON.stringify(next));
    set_state({ type: participation_type, settings: next });
  }

  return { settings: state.settings, setSettings };
}
