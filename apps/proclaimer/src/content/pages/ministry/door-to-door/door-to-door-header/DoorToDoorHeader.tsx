import { useState } from "react";
import { IonToolbar, IonTitle, IonButtons, IonBackButton } from "@ionic/react";
import { checkmarkOutline } from "ionicons/icons";
import { MapIconButton } from "@amodeo/proclaimer/ui/components/inputs/button/icon/map/MapIconButton";
import { SettingsIconButton } from "@amodeo/proclaimer/ui/components/inputs/button/icon/settings/SettingsIconButton";
import { ReturnVisitIconButton } from "@amodeo/proclaimer/ui/components/inputs/button/icon/return-visit/ReturnVisitIconButton";
import { EditIconButton } from "@amodeo/proclaimer/ui/components/inputs/button/icon/edit/EditIconButton";
import { usePermissions } from "@amodeo/proclaimer/feature/permission";
import { useMapEditMode } from "../shared/hooks/useMapEditModeContext";
import { useSelectedMap } from "../shared/hooks/useSelectedMapContext";
import { MapModal } from "./components/map-modal/MapModal";
import { SettingsModal } from "./components/settings-modal/SettingsModal";
import { ReturnVisitListModal } from "./components/return-visit-list-modal/ReturnVisitListModal";
import { useAllReturnVisits } from "./components/return-visit-list-modal/hooks/useAllReturnVisits";
import { useMapZoom } from "../door-to-door-content/context/mapZoomContext";
import { useSelectedMapName } from "../shared/hooks/useSelectedMapName";
import type { ReturnVisit } from "../door-to-door-content/components/layers/return-visit-source/types";

export function DoorToDoorHeader() {
  const [show_map, set_show_map] = useState(false);
  const [show_settings, set_show_settings] = useState(false);
  const [show_return_visits, set_show_return_visits] = useState(false);
  const { zoomToMap, zoomToRef } = useMapZoom();
  const selectedMapName = useSelectedMapName();
  const return_visits = useAllReturnVisits();
  const has_return_visits = return_visits !== null && return_visits.length > 0;
  const { editing, setEditing, requestAddMap } = useMapEditMode();
  const { selectMap } = useSelectedMap();
  const { has_service_overseer, has_congregation_admin, is_super_admin, has_territory_servant } =
    usePermissions();
  const can_edit_map =
    has_service_overseer || has_congregation_admin || is_super_admin || has_territory_servant;

  function handleReturnVisitSelect(rv: ReturnVisit) {
    if (rv.coordinates && Array.isArray(rv.coordinates) && rv.coordinates.length === 2) {
      zoomToRef.current?.([rv.coordinates[0], rv.coordinates[1]]);
    }
  }

  return (
    <IonToolbar>
      <IonButtons slot="start">
        <IonBackButton />
      </IonButtons>
      <IonTitle>{selectedMapName ?? "Door To Door"}</IonTitle>
      <IonButtons slot="end">
        {can_edit_map && (
          <EditIconButton
            color={editing ? "primary" : undefined}
            icon={editing ? checkmarkOutline : undefined}
            on_click={() => setEditing(!editing)}
          />
        )}
        {has_return_visits && (
          <ReturnVisitIconButton on_click={() => set_show_return_visits(true)} />
        )}
        <MapIconButton on_click={() => set_show_map(true)} />
        <SettingsIconButton on_click={() => set_show_settings(true)} />
      </IonButtons>
      <MapModal
        is_open={show_map}
        on_dismiss={() => set_show_map(false)}
        onMapSelect={zoomToMap}
        onSelectMap={(map) => {
          if (map.id) {
            selectMap(map.id);
          }
        }}
        onAddMap={
          can_edit_map
            ? () => {
                set_show_map(false);
                requestAddMap();
              }
            : undefined
        }
        editing={editing}
      />
      <SettingsModal is_open={show_settings} on_dismiss={() => set_show_settings(false)} />
      <ReturnVisitListModal
        is_open={show_return_visits}
        on_dismiss={() => set_show_return_visits(false)}
        on_select={handleReturnVisitSelect}
      />
    </IonToolbar>
  );
}
