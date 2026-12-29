import { useEffect, useRef, useState } from "react";
import { IonPage, IonHeader, IonContent } from "@ionic/react";
import { Redirect } from "react-router-dom";
import { ServiceOverseerMapHeader } from "@amodeo/proclaimer/feature/map";
import { ServiceOverseerMapContent } from "@amodeo/proclaimer/feature/map";
import { MapMenu } from "@amodeo/proclaimer/feature/map";
import type { FitBoundsFn } from "@amodeo/proclaimer/feature/map";
import { useMapPage } from "@amodeo/proclaimer/feature/map";
import {
  type ScreenshotSettings,
  DEFAULT_SCREENSHOT_SETTINGS,
  screenshotSettingsSchema,
} from "@amodeo/proclaimer/feature/map";
import {
  type CustomLocalStyleSettings,
  DEFAULT_CUSTOM_LOCAL_STYLE_SETTINGS,
  customLocalStyleSettingsSchema,
} from "@amodeo/proclaimer/ui/vendor/mapbox/custom-local-style-settings";
import {
  localStorageKeys,
  localStorageKeyWithVariant,
} from "@amodeo/proclaimer/util/localStorageKeys";
import {
  selectableStyles,
  type SelectableStyleId,
} from "@amodeo/proclaimer/ui/vendor/mapbox/mapbox-styles";
import { useStoredCongregation } from "@amodeo/proclaimer/feature/congregation";
import { usePermissions } from "@amodeo/proclaimer/feature/permission";
import { mapCollection } from "@amodeo/proclaimer/feature/territory";
import { boundaryToBounds } from "@amodeo/proclaimer/feature/map";

const SERVICE_OVERSEER_MAP_STYLE_KEY = localStorageKeyWithVariant("mapStyle", "service-overseer");

function isSelectableStyleId(value: string): value is SelectableStyleId {
  return selectableStyles.some((s) => s.id === value);
}

function ServiceOverseerMapPage() {
  const fitBoundsRef = useRef<FitBoundsFn | null>(null);
  const save_settings_timeout_ref = useRef<ReturnType<typeof setTimeout> | null>(null);
  const save_style_timeout_ref = useRef<ReturnType<typeof setTimeout> | null>(null);
  const save_custom_local_style_timeout_ref = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [style_id, set_style_id] = useState<SelectableStyleId>(() => {
    try {
      const stored = localStorage.getItem(SERVICE_OVERSEER_MAP_STYLE_KEY);
      if (stored && isSelectableStyleId(stored)) {
        return stored;
      }
    } catch {
      /* ignore */
    }
    return "custom-local";
  });
  const [screenshot_settings, set_screenshot_settings] = useState<ScreenshotSettings>(() => {
    try {
      const stored = localStorage.getItem(localStorageKeys.screenshotSettings);
      if (stored) {
        return screenshotSettingsSchema.parse({
          ...DEFAULT_SCREENSHOT_SETTINGS,
          ...(JSON.parse(stored) as Record<string, unknown>),
        });
      }
    } catch {
      /* ignore */
    }
    return DEFAULT_SCREENSHOT_SETTINGS;
  });
  const [custom_local_style_settings, set_custom_local_style_settings] =
    useState<CustomLocalStyleSettings>(() => {
      try {
        const stored = localStorage.getItem(localStorageKeys.customLocalStyleSettings);
        if (stored) {
          return customLocalStyleSettingsSchema.parse({
            ...DEFAULT_CUSTOM_LOCAL_STYLE_SETTINGS,
            ...(JSON.parse(stored) as Record<string, unknown>),
          });
        }
      } catch {
        /* ignore */
      }
      return DEFAULT_CUSTOM_LOCAL_STYLE_SETTINGS;
    });
  const [kml_geojson, set_kml_geojson] = useState<GeoJSON.FeatureCollection | null>(null);
  const congregation = useStoredCongregation();
  const permissions = usePermissions();
  const can_edit_maps =
    permissions.has_territory_servant ||
    permissions.has_service_overseer ||
    permissions.has_congregation_admin ||
    permissions.is_super_admin;
  const can_edit_do_not_call = can_edit_maps;

  function handleScreenshotSettingsChange(settings: ScreenshotSettings) {
    set_screenshot_settings(settings);
    if (save_settings_timeout_ref.current) clearTimeout(save_settings_timeout_ref.current);
    save_settings_timeout_ref.current = setTimeout(() => {
      try {
        localStorage.setItem(localStorageKeys.screenshotSettings, JSON.stringify(settings));
      } catch {
        /* ignore */
      }
    }, 500);
  }

  function handleStyleIdChange(nextStyleId: SelectableStyleId) {
    set_style_id(nextStyleId);
    if (save_style_timeout_ref.current) clearTimeout(save_style_timeout_ref.current);
    save_style_timeout_ref.current = setTimeout(() => {
      try {
        localStorage.setItem(SERVICE_OVERSEER_MAP_STYLE_KEY, nextStyleId);
      } catch {
        /* ignore */
      }
    }, 500);
  }

  function handleCustomLocalStyleSettingsChange(settings: CustomLocalStyleSettings) {
    set_custom_local_style_settings(settings);
    if (save_custom_local_style_timeout_ref.current)
      clearTimeout(save_custom_local_style_timeout_ref.current);
    save_custom_local_style_timeout_ref.current = setTimeout(() => {
      try {
        localStorage.setItem(localStorageKeys.customLocalStyleSettings, JSON.stringify(settings));
      } catch {
        /* ignore */
      }
    }, 500);
  }

  useEffect(() => {
    return () => {
      if (save_settings_timeout_ref.current) clearTimeout(save_settings_timeout_ref.current);
      if (save_style_timeout_ref.current) clearTimeout(save_style_timeout_ref.current);
      if (save_custom_local_style_timeout_ref.current)
        clearTimeout(save_custom_local_style_timeout_ref.current);
    };
  }, []);

  const {
    selected_map,
    selected_block,
    has_pending_changes,
    handleSelect,
    handleDeselect,
    handlePendingChange,
    handleBlockPendingChange,
    screenshot_mode,
    handleToggleScreenshot,
    handleEditBoundary,
    handleRenameBlock,
    handleUpdateMap,
    handleEditBlock,
    handleDeleteBlock,
    handleDeleteMap,
    handleAddBlock,
    handleSave,
  } = useMapPage((bounds) => bounds && fitBoundsRef.current?.(bounds));

  if (permissions.is_loaded && !can_edit_maps) {
    return <Redirect to="/home" />;
  }

  function handleCreateMapFromBoundary(name: string, boundary: number[][]) {
    const congregation_id = congregation?.id;
    if (!congregation_id) return;
    const bounds = boundaryToBounds(boundary);
    if (!bounds) return;
    const id = crypto.randomUUID();
    mapCollection.insert({
      id,
      congregation_id,
      name,
      boundary: boundary as [number, number][],
      blocks: null,
    });
    set_kml_geojson(null);
    handleSelect({
      type: "map",
      id,
      name,
      details: null,
      url: null,
      boundary,
      bounds,
      blocks: null,
    });
  }

  return (
    <>
      <MapMenu
        hasPendingChanges={has_pending_changes}
        onSave={handleSave}
        selectedMap={selected_map}
        onDeselect={handleDeselect}
        screenshotMode={screenshot_mode}
        screenshotSettings={screenshot_settings}
        onScreenshotSettingsChange={handleScreenshotSettingsChange}
        onToggleScreenshot={handleToggleScreenshot}
        onEditBoundary={handleEditBoundary}
        onUpdateMap={handleUpdateMap}
        onRenameBlock={handleRenameBlock}
        onDeleteMap={handleDeleteMap}
        onEditBlock={handleEditBlock}
        onDeleteBlock={handleDeleteBlock}
        onAddBlock={handleAddBlock}
        styleId={style_id}
        onStyleIdChange={handleStyleIdChange}
        customLocalStyleSettings={custom_local_style_settings}
        onCustomLocalStyleSettingsChange={handleCustomLocalStyleSettingsChange}
      />
      <IonPage id="map-content">
        <IonHeader>
          <ServiceOverseerMapHeader
            onSelect={handleSelect}
            onImportKml={set_kml_geojson}
            selected_map={selected_map}
          />
        </IonHeader>
        <IonContent className="content-full" scrollY={false}>
          <ServiceOverseerMapContent
            fitBoundsRef={fitBoundsRef}
            selectedMap={selected_map}
            selectedBlock={selected_block}
            screenshotMode={screenshot_mode}
            screenshotSettings={screenshot_settings}
            onPendingChange={handlePendingChange}
            onBlockPendingChange={handleBlockPendingChange}
            styleId={style_id}
            customLocalStyleSettings={custom_local_style_settings}
            kmlGeoJson={kml_geojson}
            canEditDoNotCall={can_edit_do_not_call}
            onCreateMapFromBoundary={handleCreateMapFromBoundary}
          />
        </IonContent>
      </IonPage>
    </>
  );
}

export default ServiceOverseerMapPage;
