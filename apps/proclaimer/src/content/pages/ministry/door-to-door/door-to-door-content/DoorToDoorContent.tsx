import { useEffect, useRef, useState } from "react";
import { IonFab, IonFabButton, IonIcon, useIonAlert } from "@ionic/react";
import { add, createOutline, mapOutline } from "ionicons/icons";
import { MapView } from "@amodeo/proclaimer/ui/vendor/mapbox/MapView";
import { mapboxToken } from "@amodeo/proclaimer/ui/vendor/mapbox/mapbox-token";
import { NotAtHomeSource } from "./components/not-at-home-source/NotAtHomeSource";
import { NotAtHomeAlert } from "./components/not-at-home-source/components/not-at-home-alert/NotAtHomeAlert";
import { NotAtHomeUnitModal } from "./components/not-at-home-source/components/not-at-home-unit-modal/NotAtHomeUnitModal";
import type { NotAtHome } from "./components/not-at-home-source/types";
import { DoorToDoorModal } from "./components/door-to-door-modal/DoorToDoorModal";
import { MapZoomToController } from "./components/map-zoom-to-controller/MapZoomToController";
import { MapShareActionSheet } from "@amodeo/proclaimer/ui/components/display/map-share-action-sheet/MapShareActionSheet";
import { NotAtHomeEditLocationMarker } from "./components/not-at-home-source/components/not-at-home-location-editor/NotAtHomeEditLocationMarker";
import { NotAtHomeEditLocationFabs } from "./components/not-at-home-source/components/not-at-home-location-editor/NotAtHomeEditLocationFabs";
import { MapMasterLayer } from "./components/layers/map-master-layer/MapMasterLayer";
import { MapsLayer } from "./components/layers/maps-layer/MapsLayer";
import { BlocksLayer } from "./components/layers/blocks-layer/BlocksLayer";
import { useMapZoom } from "./context/mapZoomContext";
import { DoNotCallSource } from "@amodeo/proclaimer/feature/map";
import { DoNotCallAlert } from "@amodeo/proclaimer/feature/map";
import { useDoNotCallLocationEditor } from "@amodeo/proclaimer/feature/map";
import type { DoNotCall } from "@amodeo/proclaimer/feature/map";
import { doNotCallCollection } from "@amodeo/proclaimer/feature/territory";
import { usePermissions } from "@amodeo/proclaimer/feature/permission";
import { useStoredCongregation } from "@amodeo/proclaimer/feature/congregation";
import {
  MapEditDetailsModal,
  MapEditLayer,
  MapExportModal,
  MapsListModal,
  MasterMapLayer as EditMasterMapLayer,
  MapsLayer as EditMapsLayer,
  mapRowKey,
  recordRecentMapSelection,
  useMapPolygons,
  useMasterMap,
  useSettings,
  type MapEditCreateFeatureRequest,
  type MapEditDetailsNewFeature,
} from "@amodeo/proclaimer/feature/map-editor";
import { useMapStyle } from "@proclaimer-content/pages/ministry/door-to-door/shared/hooks/useMapStyleContext";
import { useQuickLinks } from "@proclaimer-content/pages/ministry/door-to-door/shared/hooks/useQuickLinksContext";
import { useMapEditMode } from "@proclaimer-content/pages/ministry/door-to-door/shared/hooks/useMapEditModeContext";
import { useSelectedMap } from "@proclaimer-content/pages/ministry/door-to-door/shared/hooks/useSelectedMapContext";
import { QuickLinksFab } from "./components/quick-links-fab/QuickLinksFab";
import { useNotAtHomeLocationEditor } from "./hooks/useNotAtHomeLocationEditor";
import { useReturnVisitLocationEditor } from "./hooks/useReturnVisitLocationEditor";
import { ReturnVisitSource } from "./components/layers/return-visit-source/ReturnVisitSource";
import type { ReturnVisit } from "./components/layers/return-visit-source/types";
import { ReturnVisitModal } from "./components/return-visit-modal/ReturnVisitModal";
import { ReturnVisitUnitModal } from "./components/layers/return-visit-source/components/return-visit-unit-modal/ReturnVisitUnitModal";
import { useRecentMaps } from "../door-to-door-header/components/map-modal/hooks/useRecentMaps";

type ShareLocation = {
  lat: number;
  lng: number;
};

export function DoorToDoorContent() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedNotAtHome, setSelectedNotAtHome] = useState<NotAtHome | null>(null);
  const [selectedUnitsKey, setSelectedUnitsKey] = useState<string | null>(null);
  const [shareLocation, setShareLocation] = useState<ShareLocation | null>(null);
  const [selectedDoNotCall, setSelectedDoNotCall] = useState<DoNotCall | null>(null);
  const [selectedReturnVisit, setSelectedReturnVisit] = useState<ReturnVisit | null>(null);
  const [selectedReturnVisitGroupKey, setSelectedReturnVisitGroupKey] = useState<string | null>(
    null,
  );
  const [mapsOpen, setMapsOpen] = useState(false);
  const [editDetailsOpen, setEditDetailsOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [createFeature, setCreateFeature] = useState<MapEditCreateFeatureRequest | null>(null);
  const [selectedMapFitKey, setSelectedMapFitKey] = useState(0);
  const pendingCreatedMapRef = useRef<string | null>(null);
  const [presentAlert] = useIonAlert();
  const nahLocationEditor = useNotAtHomeLocationEditor();
  const rvLocationEditor = useReturnVisitLocationEditor();
  const dncLocationEditor = useDoNotCallLocationEditor();
  const activeEditor = nahLocationEditor.isEditing
    ? nahLocationEditor
    : rvLocationEditor.isEditing
      ? rvLocationEditor
      : dncLocationEditor;
  const { zoomToRef } = useMapZoom();
  const { styleId } = useMapStyle();
  const { fabVisible } = useQuickLinks();
  const { editing } = useMapEditMode();
  const { selectedMapId, selectMap } = useSelectedMap();
  const congregation = useStoredCongregation();
  const congregationId = congregation?.id ?? "";
  const { maps: mapRows } = useMapPolygons(congregationId);
  const { bounds: masterBounds } = useMasterMap(congregationId);
  const { settings: mapEditorSettings, updateSettings: updateMapEditorSettings } = useSettings();
  const { recentMaps } = useRecentMaps();
  const { has_service_overseer, has_congregation_admin, is_super_admin, has_territory_servant } =
    usePermissions();
  const can_edit_map =
    has_service_overseer || has_congregation_admin || is_super_admin || has_territory_servant;
  const can_delete_do_not_call = can_edit_map;

  useEffect(() => {
    if (!editing) {
      setMapsOpen(false);
      setEditDetailsOpen(false);
      setExportOpen(false);
      setCreateFeature(null);
    }
  }, [editing]);

  const showSaveFailed = (message: string) => {
    void presentAlert({ header: "Save Failed", message, buttons: ["OK"] });
  };

  const startFeatureCreation = (feature: MapEditDetailsNewFeature) => {
    setEditDetailsOpen(false);
    setSelectedMapFitKey((current) => current + 1);
    setCreateFeature({
      ...feature,
      key: crypto.randomUUID(),
      blockId: crypto.randomUUID(),
    });
  };

  const startNewMapCreation = () => {
    void presentAlert({
      header: "New Map",
      inputs: [{ name: "name", type: "text", placeholder: "Map name" }],
      buttons: [
        { text: "Cancel", role: "cancel" },
        {
          text: "Draw",
          handler: (data: Record<string, string>) => {
            const name = (data.name ?? "").trim();
            if (!name) {
              return false;
            }
            setMapsOpen(false);
            setEditDetailsOpen(false);
            const mapId = crypto.randomUUID();
            pendingCreatedMapRef.current = mapId;
            setCreateFeature({
              key: crypto.randomUUID(),
              mapId,
              type: "map",
              name,
            });
          },
        },
      ],
    });
  };

  const handleSelectMapKey = (key: string) => {
    pendingCreatedMapRef.current = null;
    setMapsOpen(false);
    const row = mapRows.find((entry) => mapRowKey(entry) === key);
    if (row?.id) {
      selectMap(row.id);
    }
    setSelectedMapFitKey((current) => current + 1);
    if (congregationId) {
      void updateMapEditorSettings({
        recentSelectedMaps: recordRecentMapSelection(
          mapEditorSettings.recentSelectedMaps,
          congregationId,
          key,
          selectedMapId,
        ),
      }).catch((error: unknown) => {
        console.warn("Failed to persist recent map selection", error);
      });
    }
  };

  const selectCreatedMap = (key: string) => {
    if (pendingCreatedMapRef.current !== key) {
      return;
    }
    pendingCreatedMapRef.current = null;
    handleSelectMapKey(key);
  };

  const noopSelect = () => {};

  return (
    <>
      <MapView
        id="door-to-door"
        style={{ position: "absolute", inset: 0 }}
        height="100%"
        styleId={styleId}
        on_long_press={
          editing ? undefined : (lngLat) => setShareLocation({ lat: lngLat.lat, lng: lngLat.lng })
        }
      >
        {editing ? (
          <>
            <EditMasterMapLayer congregationId={congregationId} />
            <EditMapsLayer
              congregationId={congregationId}
              autoFitBounds={!selectedMapId}
              fallbackBounds={masterBounds}
              selectedMap={selectedMapId}
              selectedMapFitKey={selectedMapFitKey}
            />
            <MapEditLayer
              key={congregationId}
              congregationId={congregationId}
              selectedMap={selectedMapId}
              colorScheme={mapEditorSettings.mapEditColorScheme}
              createFeature={createFeature}
              onCreateFeatureEnd={() => setCreateFeature(null)}
              onCreateMap={selectCreatedMap}
              onError={showSaveFailed}
            />
          </>
        ) : (
          <>
            <MapMasterLayer />
            <MapsLayer />
            <BlocksLayer />
          </>
        )}
        <DoNotCallSource onSelect={editing ? noopSelect : setSelectedDoNotCall} />
        <ReturnVisitSource
          onSelect={editing ? noopSelect : setSelectedReturnVisit}
          onSelectGroup={editing ? noopSelect : setSelectedReturnVisitGroupKey}
        />
        <NotAtHomeSource
          onSelect={editing ? noopSelect : setSelectedNotAtHome}
          onSelectUnits={editing ? noopSelect : setSelectedUnitsKey}
        />
        {activeEditor.editingCoordinates && (
          <NotAtHomeEditLocationMarker
            coordinates={activeEditor.editingCoordinates}
            onChange={activeEditor.updateCoordinates}
          />
        )}
        <MapZoomToController zoomToRef={zoomToRef} />
      </MapView>

      {!editing && !activeEditor.isEditing && (
        <IonFab vertical="bottom" horizontal="end" slot="fixed">
          <IonFabButton onClick={() => setIsModalOpen(true)}>
            <IonIcon icon={add} />
          </IonFabButton>
        </IonFab>
      )}

      {editing && !createFeature && (
        <>
          <IonFab vertical="bottom" horizontal="start" slot="fixed">
            <IonFabButton onClick={() => setMapsOpen(true)} aria-label="Select map">
              <IonIcon icon={mapOutline} />
            </IonFabButton>
          </IonFab>
          <IonFab vertical="bottom" horizontal="end" slot="fixed">
            <IonFabButton
              onClick={() => setEditDetailsOpen(true)}
              aria-label="Edit selected map details"
            >
              <IonIcon icon={createOutline} />
            </IonFabButton>
          </IonFab>
        </>
      )}

      {fabVisible && !editing && <QuickLinksFab />}
      {activeEditor.isEditing && (
        <NotAtHomeEditLocationFabs
          onSave={activeEditor.saveEditing}
          onCancel={activeEditor.cancelEditing}
        />
      )}

      <DoorToDoorModal
        isOpen={isModalOpen}
        onDidDismiss={() => setIsModalOpen(false)}
        onSave={(coordinates) => {
          setIsModalOpen(false);
          zoomToRef.current?.(coordinates);
        }}
      />

      <ReturnVisitModal
        selected={selectedReturnVisit}
        onDismiss={() => setSelectedReturnVisit(null)}
        onEditLocation={(rv) => {
          setSelectedReturnVisit(null);
          rvLocationEditor.startEditing(rv);
        }}
      />
      <ReturnVisitUnitModal
        groupKey={selectedReturnVisitGroupKey}
        onDismiss={() => setSelectedReturnVisitGroupKey(null)}
      />

      <DoNotCallAlert
        selected={selectedDoNotCall}
        onDismiss={() => setSelectedDoNotCall(null)}
        onDelete={can_delete_do_not_call ? (id) => doNotCallCollection.delete(id) : undefined}
        onEditLocation={
          can_edit_map
            ? () => {
                if (selectedDoNotCall) {
                  dncLocationEditor.startEditing(selectedDoNotCall);
                }
              }
            : undefined
        }
      />
      <NotAtHomeAlert
        selected={selectedNotAtHome}
        onDismiss={() => setSelectedNotAtHome(null)}
        onEditLocation={() => {
          if (selectedNotAtHome) {
            nahLocationEditor.startEditing(selectedNotAtHome);
            setSelectedNotAtHome(null);
          }
        }}
      />
      <NotAtHomeUnitModal groupKey={selectedUnitsKey} onDismiss={() => setSelectedUnitsKey(null)} />

      <MapShareActionSheet
        lat={shareLocation?.lat ?? 0}
        lng={shareLocation?.lng ?? 0}
        is_open={shareLocation !== null}
        on_dismiss={() => setShareLocation(null)}
      />

      {editing ? (
        <>
          <MapsListModal
            isOpen={mapsOpen}
            onDidDismiss={() => setMapsOpen(false)}
            congregationId={congregationId}
            selectedMap={selectedMapId}
            recentMapKeys={recentMaps.map((map) => map.id)}
            recentMapCount={mapEditorSettings.recentMapCount}
            onSelect={handleSelectMapKey}
            onAddMap={
              congregationId.length > 0 && can_edit_map && !createFeature
                ? startNewMapCreation
                : undefined
            }
          />
          <MapEditDetailsModal
            isOpen={editDetailsOpen}
            onDidDismiss={() => setEditDetailsOpen(false)}
            congregationId={congregationId}
            selectedMap={selectedMapId}
            onAddFeature={startFeatureCreation}
            onExportImage={() => setExportOpen(true)}
          />
          <MapExportModal
            isOpen={exportOpen}
            onDidDismiss={() => setExportOpen(false)}
            accessToken={mapboxToken}
            congregationId={congregationId}
            selectedMap={selectedMapId}
          />
        </>
      ) : null}
    </>
  );
}
