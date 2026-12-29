import { useEffect, useState } from "react";

import { localStorageKeys } from "../../util/localStorageKeys.ts";
import { getStoredTheme, getSystemTheme } from "../../util/theme/utils.ts";
import type {
  MapExportViewsByCongregation,
  MapStreetLabelsByCongregation,
} from "./export/schema.ts";

export const MAP_EDIT_COLOR_SCHEMES = ["standard", "multicolored"] as const;

export type MapEditColorScheme = (typeof MAP_EDIT_COLOR_SCHEMES)[number];

export function isMapEditColorScheme(value: unknown): value is MapEditColorScheme {
  return MAP_EDIT_COLOR_SCHEMES.includes(value as MapEditColorScheme);
}

export const NOT_AT_HOME_VISIBILITIES = ["all", "hide_old", "hide_new"] as const;

export type NotAtHomeVisibility = (typeof NOT_AT_HOME_VISIBILITIES)[number];

export function isNotAtHomeVisibility(value: unknown): value is NotAtHomeVisibility {
  return NOT_AT_HOME_VISIBILITIES.includes(value as NotAtHomeVisibility);
}

export const NOT_AT_HOME_STALE_DAY_CHOICES = [0, 1, 7, 14, 21, 28, 60, 90, 120] as const;

export const RECENT_MAP_COUNT_CHOICES = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;

export const RECENT_SELECTED_MAPS_MAX_LENGTH = 10;

export type ThemeMode = "light" | "dark" | "system";

export interface MapEditorSettings {
  congregationId: string;
  selectedMaps: Record<string, string>;
  recentSelectedMaps: Record<string, string[]>;
  recentMapCount: number;
  mapEditColorScheme: MapEditColorScheme;
  mapStreetLabels: MapStreetLabelsByCongregation;
  mapExportViews: MapExportViewsByCongregation;
  notAtHomeStaleDays: number;
  notAtHomeVisibility: NotAtHomeVisibility;
}

export type MapEditorSettingsKey = keyof MapEditorSettings;

export type MapEditorSettingsPatch = Partial<MapEditorSettings>;

const STORAGE_KEY = "proclaimer:map_editor_settings";
const SETTINGS_CHANGED_EVENT = "proclaimer:map_editor_settings_changed";

const DEFAULT_SETTINGS: MapEditorSettings = {
  congregationId: "",
  selectedMaps: {},
  recentSelectedMaps: {},
  recentMapCount: 5,
  mapEditColorScheme: "multicolored",
  mapStreetLabels: {},
  mapExportViews: {},
  notAtHomeStaleDays: 90,
  notAtHomeVisibility: "all",
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readNotAtHomeStaleDays(): number {
  const raw = localStorage.getItem(localStorageKeys.notAtHomeStaleDays);
  const parsed = raw === null ? NaN : Number(raw);
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : DEFAULT_SETTINGS.notAtHomeStaleDays;
}

function readNotAtHomeVisibility(): NotAtHomeVisibility {
  const raw = localStorage.getItem(localStorageKeys.notAtHomeVisibility);
  return isNotAtHomeVisibility(raw) ? raw : DEFAULT_SETTINGS.notAtHomeVisibility;
}

function readStoredDocument(): Partial<MapEditorSettings> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    return isRecord(parsed) ? (parsed as Partial<MapEditorSettings>) : {};
  } catch {
    return {};
  }
}

export function readMapEditorSettings(): MapEditorSettings {
  const stored = readStoredDocument();
  return {
    ...DEFAULT_SETTINGS,
    ...stored,
    selectedMaps: isRecord(stored.selectedMaps)
      ? (stored.selectedMaps as Record<string, string>)
      : {},
    recentSelectedMaps: isRecord(stored.recentSelectedMaps)
      ? (stored.recentSelectedMaps as Record<string, string[]>)
      : {},
    mapStreetLabels: isRecord(stored.mapStreetLabels)
      ? (stored.mapStreetLabels as MapStreetLabelsByCongregation)
      : {},
    mapExportViews: isRecord(stored.mapExportViews)
      ? (stored.mapExportViews as MapExportViewsByCongregation)
      : {},
    recentMapCount:
      typeof stored.recentMapCount === "number" &&
      RECENT_MAP_COUNT_CHOICES.includes(
        stored.recentMapCount as (typeof RECENT_MAP_COUNT_CHOICES)[number],
      )
        ? stored.recentMapCount
        : DEFAULT_SETTINGS.recentMapCount,
    mapEditColorScheme: isMapEditColorScheme(stored.mapEditColorScheme)
      ? stored.mapEditColorScheme
      : DEFAULT_SETTINGS.mapEditColorScheme,
    notAtHomeStaleDays: readNotAtHomeStaleDays(),
    notAtHomeVisibility: readNotAtHomeVisibility(),
  };
}

export function writeMapEditorSettings(patch: MapEditorSettingsPatch): MapEditorSettings {
  const { notAtHomeStaleDays, notAtHomeVisibility, ...rest } = patch;
  if (notAtHomeStaleDays !== undefined) {
    localStorage.setItem(localStorageKeys.notAtHomeStaleDays, String(notAtHomeStaleDays));
  }
  if (notAtHomeVisibility !== undefined) {
    localStorage.setItem(localStorageKeys.notAtHomeVisibility, notAtHomeVisibility);
  }
  if (Object.keys(rest).length > 0) {
    const next = { ...readStoredDocument(), ...rest };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  }
  window.dispatchEvent(new Event(SETTINGS_CHANGED_EVENT));
  return readMapEditorSettings();
}

export interface MapEditorSettingsStore {
  getSettings: () => Promise<MapEditorSettings>;
}

let sharedStore: MapEditorSettingsStore | null = null;

export function getMapEditorSettingsStore(): MapEditorSettingsStore {
  sharedStore ??= {
    getSettings: async () => readMapEditorSettings(),
  };
  return sharedStore;
}

export function getSettingsStore(): Promise<MapEditorSettingsStore> {
  return Promise.resolve(getMapEditorSettingsStore());
}

export function getDefaultStorage(): Storage {
  return localStorage;
}

export function resolveIsDarkTheme(theme: ThemeMode): boolean {
  if (theme === "dark") return true;
  if (theme === "light") return false;
  return getSystemTheme() === "dark";
}

function readThemeMode(): ThemeMode {
  const stored = getStoredTheme();
  return stored === "auto" ? "system" : (stored ?? "system");
}

export interface UseMapEditorSettingsResult {
  settings: MapEditorSettings;
  theme: ThemeMode;
  isLoading: boolean;
  error: Error | null;
  updateSettings: (patch: MapEditorSettingsPatch) => Promise<MapEditorSettings>;
  setSetting: <K extends MapEditorSettingsKey>(
    key: K,
    value: MapEditorSettings[K],
  ) => Promise<MapEditorSettings>;
  store: MapEditorSettingsStore;
}

export function useSettings(): UseMapEditorSettingsResult {
  const [settings, setSettings] = useState<MapEditorSettings>(readMapEditorSettings);
  const [theme, setTheme] = useState<ThemeMode>(readThemeMode);

  useEffect(() => {
    const refresh = () => {
      setSettings(readMapEditorSettings());
      setTheme(readThemeMode());
    };
    window.addEventListener("storage", refresh);
    window.addEventListener(SETTINGS_CHANGED_EVENT, refresh);
    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener(SETTINGS_CHANGED_EVENT, refresh);
    };
  }, []);

  const store = getMapEditorSettingsStore();

  return {
    settings,
    theme,
    isLoading: false,
    error: null,
    store,
    updateSettings: async (patch) => {
      const next = writeMapEditorSettings(patch);
      setSettings(next);
      return next;
    },
    setSetting: async (key, value) => {
      const next = writeMapEditorSettings({ [key]: value } as MapEditorSettingsPatch);
      setSettings(next);
      return next;
    },
  };
}

export function recordRecentMapSelection(
  recentSelectedMaps: Record<string, string[]>,
  congregationId: string,
  mapKey: string,
  seedKey?: string | null,
): Record<string, string[]> {
  const stored = recentSelectedMaps[congregationId] ?? [];
  const existing = stored.length > 0 ? stored : seedKey ? [seedKey] : [];
  return {
    ...recentSelectedMaps,
    [congregationId]: [mapKey, ...existing.filter((key) => key !== mapKey)].slice(
      0,
      RECENT_SELECTED_MAPS_MAX_LENGTH,
    ),
  };
}
