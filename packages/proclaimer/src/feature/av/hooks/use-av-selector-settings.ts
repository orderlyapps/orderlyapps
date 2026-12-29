import { useState } from "react";
import { localStorageKeyWithVariant } from "@amodeo/proclaimer/util/localStorageKeys";
import type { AvParticipationType } from "../utils/av-participation-type-labels.ts";
import { type WeekendSortBy, type WeekendStatType } from "@amodeo/proclaimer/feature/weekend";
import { avStatTypes } from "../utils/av-stat-types.ts";

export interface AvSelectorSettings {
  sort_by: WeekendSortBy;
  stat_participation_types: WeekendStatType[];
}

const sortByValues = new Set<string>(["same_type", "any"]);

function defaultSettings(): AvSelectorSettings {
  return {
    sort_by: "any",
    stat_participation_types: [...avStatTypes],
  };
}

function readStoredSettings(participation_type: AvParticipationType): AvSelectorSettings {
  const defaults = defaultSettings();
  const key = localStorageKeyWithVariant("avSelectorSettings", participation_type);
  const stored = localStorage.getItem(key);
  if (!stored) return defaults;
  try {
    const parsed: unknown = JSON.parse(stored);
    if (typeof parsed !== "object" || parsed === null) return defaults;
    const p = parsed as Record<string, unknown>;
    const stat_type_values = new Set<string>(avStatTypes);
    return {
      sort_by:
        typeof p.sort_by === "string" && sortByValues.has(p.sort_by)
          ? (p.sort_by as WeekendSortBy)
          : defaults.sort_by,
      stat_participation_types:
        Array.isArray(p.stat_participation_types) &&
        p.stat_participation_types.length > 0 &&
        p.stat_participation_types.every((t) => stat_type_values.has(t as string))
          ? (p.stat_participation_types as WeekendStatType[])
          : defaults.stat_participation_types,
    };
  } catch {
    return defaults;
  }
}

export function useAvSelectorSettings(participation_type: AvParticipationType | undefined) {
  const settings_key = participation_type ?? "unknown";
  const [state, set_state] = useState<{
    key: string;
    settings: AvSelectorSettings;
  }>(() => ({
    key: settings_key,
    settings: participation_type ? readStoredSettings(participation_type) : defaultSettings(),
  }));

  if (state.key !== settings_key) {
    set_state({
      key: settings_key,
      settings: participation_type ? readStoredSettings(participation_type) : defaultSettings(),
    });
  }

  function setSettings(patch: Partial<AvSelectorSettings>) {
    if (!participation_type) return;
    const key = localStorageKeyWithVariant("avSelectorSettings", participation_type);
    const next = { ...state.settings, ...patch };
    localStorage.setItem(key, JSON.stringify(next));
    set_state({ key: settings_key, settings: next });
  }

  return { settings: state.settings, setSettings };
}
