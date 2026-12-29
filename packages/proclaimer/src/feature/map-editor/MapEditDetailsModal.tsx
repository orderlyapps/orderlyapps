import { useMemo, useRef, useState } from "react";

import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonModal,
  IonNote,
  IonSpinner,
  IonTitle,
  IonToolbar,
  useIonActionSheet,
  useIonAlert,
} from "@ionic/react";
import { addOutline, createOutline, imageOutline, trashOutline } from "ionicons/icons";

import { MonthHeader } from "./components/MonthHeader.tsx";
import { useMapPolygons } from "./maps/hooks.ts";
import {
  MAP_IMAGE_TYPES,
  normalizeMapImageUrl,
  saveMapImageUrl,
  uploadMapImage,
} from "./maps/image.ts";
import { MAP_EDIT_MULTICOLOR_PALETTE } from "./edit/schema.ts";
import {
  MAP_BLOCK_COLOR,
  mapRowKey,
  removeMapBlock,
  renameMapBlock,
  setMapBlockColor,
  sortMapBlocks,
  type MapBlock,
  type MapRow,
} from "./maps/schema.ts";
import { useMapTagAssignments, useMapTags } from "./tags/hooks.ts";
import { findMapTagByName, sortMapTags, type MapTagRow } from "./tags/schema.ts";

export interface MapEditDetailsNewFeature {
  mapId: string;
  type: MapBlock["type"];
  name: string;
}

export interface MapEditDetailsModalProps {
  isOpen: boolean;
  onDidDismiss: () => void;
  congregationId?: string;
  selectedMap?: string | null;
  onAddFeature?: (feature: MapEditDetailsNewFeature) => void;
  /** Opens the map image export preview for the selected map. */
  onExportImage?: () => void;
}

const featureTypeLabel = (type: MapBlock["type"]) =>
  type === "face" ? "Face" : type === "walkway" ? "Walkway" : "Block";
const blockTypeLabel = (block: MapBlock) => featureTypeLabel(block.type);
const sectionHeaderPaddingTop = 30;
const actionListStyle = { marginTop: 4, paddingBottom: 12 };

export function MapEditDetailsModal({
  isOpen,
  onDidDismiss,
  congregationId,
  selectedMap: selectedMapKey = null,
  onAddFeature,
  onExportImage,
}: MapEditDetailsModalProps) {
  const { maps, isLoading, error, collection } = useMapPolygons(congregationId);
  const [presentAlert] = useIonAlert();
  const [presentActionSheet] = useIonActionSheet();
  const imageInput = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [colorBlock, setColorBlock] = useState<MapBlock | null>(null);

  const promptImageUrl = (row: MapRow) => {
    void presentAlert({
      header: "Map Image URL",
      inputs: [{ name: "url", type: "url", value: row.url ?? "", placeholder: "https://…" }],
      buttons: [
        { text: "Cancel", role: "cancel" },
        {
          text: "Save",
          handler: (data: Record<string, string>) => {
            try {
              const url = normalizeMapImageUrl(data.url ?? "");
              if (!collection) {
                showSaveFailed("The image URL could not be saved.");
                return false;
              }
              void saveMapImageUrl(row, collection, url).catch(() => {
                showSaveFailed("The image URL could not be saved.");
              });
            } catch {
              showSaveFailed(
                "Enter a valid HTTP or HTTPS image URL, or leave it empty to remove the image.",
              );
              return false;
            }
          },
        },
      ],
    });
  };

  const importImage = async (file: File, row: MapRow) => {
    if (!collection || uploading) return;
    setUploading(true);
    try {
      await uploadMapImage(file, row, collection);
    } catch (error) {
      showSaveFailed(error instanceof Error ? error.message : "The image could not be uploaded.");
    } finally {
      setUploading(false);
    }
  };

  const map = maps.find((row) => mapRowKey(row) === selectedMapKey) ?? null;
  const { tags, collection: tagCollection } = useMapTags(congregationId);
  const { assignments, collection: assignmentCollection } = useMapTagAssignments(map?.id ?? null);
  const blocks = useMemo(
    () => sortMapBlocks(map?.blocks?.filter((block) => block.type === "block")),
    [map],
  );
  const faces = useMemo(
    () => sortMapBlocks(map?.blocks?.filter((block) => block.type === "face")),
    [map],
  );
  const walkways = useMemo(
    () => sortMapBlocks(map?.blocks?.filter((block) => block.type === "walkway")),
    [map],
  );
  const assignedTagIds = useMemo(
    () => new Set(assignments.map((assignment) => assignment.tag_id)),
    [assignments],
  );
  const assignedTags = useMemo(
    () => sortMapTags(tags.filter((tag) => tag.id != null && assignedTagIds.has(tag.id))),
    [tags, assignedTagIds],
  );

  const showSaveFailed = (failureMessage: string) => {
    void presentAlert({
      header: "Save Failed",
      message: failureMessage,
      buttons: ["OK"],
    });
  };

  const updateMap = (row: MapRow, mutate: (draft: MapRow) => void, failureMessage: string) => {
    if (!collection || !row.id) {
      showSaveFailed(failureMessage);
      return;
    }
    try {
      const tx = collection.update(row.id, mutate);
      void tx.isPersisted.promise.catch(() => showSaveFailed(failureMessage));
    } catch {
      showSaveFailed(failureMessage);
    }
  };

  const promptRenameMap = (row: MapRow) => {
    void presentAlert({
      header: "Rename Map",
      inputs: [{ name: "name", type: "text", value: row.name, placeholder: "Map name" }],
      buttons: [
        { text: "Cancel", role: "cancel" },
        {
          text: "Save",
          handler: (data: Record<string, string>) => {
            const name = (data.name ?? "").trim();
            if (!name) {
              return false;
            }
            if (name !== row.name) {
              updateMap(
                row,
                (draft) => {
                  draft.name = name;
                },
                "The map could not be renamed.",
              );
            }
          },
        },
      ],
    });
  };

  const promptEditDetails = (row: MapRow) => {
    void presentAlert({
      header: "Edit Details",
      inputs: [
        {
          name: "details",
          type: "textarea",
          value: row.details ?? "",
          placeholder: "Map details",
        },
      ],
      buttons: [
        { text: "Cancel", role: "cancel" },
        {
          text: "Save",
          handler: (data: Record<string, string>) => {
            const details = (data.details ?? "").trim();
            if (details !== (row.details ?? "").trim()) {
              updateMap(
                row,
                (draft) => {
                  draft.details = details || null;
                },
                "The map details could not be updated.",
              );
            }
          },
        },
      ],
    });
  };

  const assignTag = (
    row: MapRow,
    tag: MapTagRow,
    failureMessage = "The tag could not be added.",
  ) => {
    if (!assignmentCollection || !row.id || !tag.id) {
      showSaveFailed(failureMessage);
      return;
    }
    try {
      const tx = assignmentCollection.insert({ map_id: row.id, tag_id: tag.id });
      void tx.isPersisted.promise.catch(() => showSaveFailed(failureMessage));
    } catch {
      showSaveFailed(failureMessage);
    }
  };

  const createAndAssignTag = async (row: MapRow, name: string) => {
    if (!tagCollection || !row.id) {
      showSaveFailed("The tag could not be created.");
      return;
    }
    // Client-generated id so the assignment can be inserted without waiting
    // for a refetch of the tag row.
    const tag: MapTagRow = {
      id: crypto.randomUUID(),
      congregation_id: row.congregation_id,
      name,
    };
    try {
      const tx = tagCollection.insert(tag);
      await tx.isPersisted.promise;
    } catch {
      showSaveFailed("The tag could not be created.");
      return;
    }
    assignTag(
      row,
      tag,
      `${name} was created but could not be added. It can be added from Add Tag.`,
    );
  };

  const confirmRemoveTag = (row: MapRow, tag: MapTagRow) => {
    void presentAlert({
      header: "Remove Tag",
      message: `Remove ${tag.name} from ${row.name}?`,
      buttons: [
        { text: "Cancel", role: "cancel" },
        {
          text: "Remove",
          role: "destructive",
          handler: () => {
            const assignment = assignments.find((a) => a.map_id === row.id && a.tag_id === tag.id);
            if (!assignmentCollection || !assignment?.id) {
              showSaveFailed("The tag could not be removed.");
              return;
            }
            try {
              const tx = assignmentCollection.delete(assignment.id);
              void tx.isPersisted.promise.catch(() =>
                showSaveFailed("The tag could not be removed."),
              );
            } catch {
              showSaveFailed("The tag could not be removed.");
            }
          },
        },
      ],
    });
  };

  const promptNewTag = (row: MapRow) => {
    void presentAlert({
      header: "New Tag",
      inputs: [{ name: "name", type: "text", placeholder: "Tag name" }],
      buttons: [
        { text: "Cancel", role: "cancel" },
        {
          text: "Save",
          handler: (data: Record<string, string>) => {
            const name = (data.name ?? "").trim();
            if (!name) {
              return false;
            }
            const existing = findMapTagByName(tags, name);
            if (existing) {
              if (existing.id && assignedTagIds.has(existing.id)) {
                void presentAlert({
                  header: "Tag Already Added",
                  message: `${existing.name} is already on ${row.name}.`,
                  buttons: ["OK"],
                });
              } else {
                assignTag(row, existing);
              }
              return;
            }
            void createAndAssignTag(row, name);
          },
        },
      ],
    });
  };

  const promptAddTag = (row: MapRow) => {
    const available = sortMapTags(tags.filter((tag) => tag.id && !assignedTagIds.has(tag.id)));
    void presentActionSheet({
      header: "Add Tag",
      buttons: [
        ...available.map((tag) => ({
          text: tag.name,
          handler: () => {
            assignTag(row, tag);
          },
        })),
        {
          text: "New Tag",
          handler: () => {
            promptNewTag(row);
          },
        },
        { text: "Cancel", role: "cancel" },
      ],
    });
  };

  const promptRenameBlock = (row: MapRow, block: MapBlock) => {
    const label = blockTypeLabel(block);
    void presentAlert({
      header: `Rename ${label}`,
      inputs: [{ name: "name", type: "text", value: block.name, placeholder: `${label} name` }],
      buttons: [
        { text: "Cancel", role: "cancel" },
        {
          text: "Save",
          handler: (data: Record<string, string>) => {
            const name = (data.name ?? "").trim();
            if (!name) {
              return false;
            }
            if (name !== block.name) {
              updateMap(
                row,
                (draft) => {
                  draft.blocks = renameMapBlock(draft.blocks, block.id, name);
                },
                `The ${label.toLowerCase()} could not be renamed.`,
              );
            }
          },
        },
      ],
    });
  };

  const confirmDeleteBlock = (row: MapRow, block: MapBlock) => {
    const label = blockTypeLabel(block);
    void presentAlert({
      header: `Delete ${label}`,
      message: `Delete ${block.name}? This cannot be undone.`,
      buttons: [
        { text: "Cancel", role: "cancel" },
        {
          text: "Delete",
          role: "destructive",
          handler: () => {
            updateMap(
              row,
              (draft) => {
                draft.blocks = removeMapBlock(draft.blocks, block.id);
              },
              `The ${label.toLowerCase()} could not be deleted.`,
            );
          },
        },
      ],
    });
  };

  const selectBlockColor = (color: string | undefined) => {
    const block = colorBlock;
    if (!map || !block) {
      return;
    }
    setColorBlock(null);
    updateMap(
      map,
      (draft) => {
        draft.blocks = setMapBlockColor(draft.blocks, block.id, color);
      },
      `The ${blockTypeLabel(block).toLowerCase()} color could not be saved.`,
    );
  };

  const promptNewFeature = (row: MapRow, type: MapBlock["type"]) => {
    const label = featureTypeLabel(type);
    const mapId = row.id;
    if (!mapId || !onAddFeature) {
      showSaveFailed(`The ${label.toLowerCase()} could not be created.`);
      return;
    }
    void presentAlert({
      header: `New ${label}`,
      inputs: [{ name: "name", type: "text", placeholder: `${label} name` }],
      buttons: [
        { text: "Cancel", role: "cancel" },
        {
          text: "Draw",
          handler: (data: Record<string, string>) => {
            const name = (data.name ?? "").trim();
            if (!name) {
              return false;
            }
            onDidDismiss();
            onAddFeature({ mapId, type, name });
          },
        },
      ],
    });
  };

  const blockGroup = (row: MapRow, title: string, items: MapBlock[], type: MapBlock["type"]) => (
    <>
      <MonthHeader label={title} paddingTop={sectionHeaderPaddingTop} color="medium" />
      <IonList style={actionListStyle}>
        {items.length === 0 ? (
          <IonItem lines="none">
            <IonNote color="medium">No {title.toLowerCase()}</IonNote>
          </IonItem>
        ) : (
          items.map((block) => (
            <IonItem key={block.id}>
              <IonLabel>{block.name}</IonLabel>
              {block.type !== "walkway" ? (
                <IonButton
                  slot="end"
                  fill="clear"
                  aria-label={`${block.name} color`}
                  onClick={() => setColorBlock(block)}
                >
                  <span
                    slot="icon-only"
                    style={{
                      display: "block",
                      width: 18,
                      height: 18,
                      borderRadius: "50%",
                      background: block.color ?? MAP_BLOCK_COLOR,
                      border: "1px solid rgba(0, 0, 0, 0.25)",
                    }}
                  />
                </IonButton>
              ) : null}
              <IonButton
                slot="end"
                fill="clear"
                aria-label={`Rename ${block.name}`}
                onClick={() => promptRenameBlock(row, block)}
              >
                <IonIcon slot="icon-only" icon={createOutline} />
              </IonButton>
              <IonButton
                slot="end"
                fill="clear"
                aria-label={`Delete ${block.name}`}
                onClick={() => confirmDeleteBlock(row, block)}
              >
                <IonIcon slot="icon-only" icon={trashOutline} color="danger" />
              </IonButton>
            </IonItem>
          ))
        )}
        {onAddFeature ? (
          <IonItem button detail={false} lines="none" onClick={() => promptNewFeature(row, type)}>
            <IonIcon icon={addOutline} slot="start" color="primary" />
            <IonLabel color="primary">Add {featureTypeLabel(type)}</IonLabel>
          </IonItem>
        ) : null}
      </IonList>
    </>
  );

  const mapInputs = map ? (
    <>
      <MonthHeader label="Map" paddingTop={sectionHeaderPaddingTop} color="medium" />
      <IonList style={{ marginTop: 4 }}>
        <IonItem>
          <IonLabel>
            <h2>Name</h2>
            <p>{map.name}</p>
          </IonLabel>
          <IonButton
            slot="end"
            fill="clear"
            aria-label={`Rename ${map.name}`}
            onClick={() => promptRenameMap(map)}
          >
            <IonIcon slot="icon-only" icon={createOutline} />
          </IonButton>
        </IonItem>
        <IonItem>
          <IonLabel>
            <h2>Details</h2>
            <p>{map.details?.trim() ? map.details : "None"}</p>
          </IonLabel>
          <IonButton
            slot="end"
            fill="clear"
            aria-label={`Edit ${map.name} details`}
            onClick={() => promptEditDetails(map)}
          >
            <IonIcon slot="icon-only" icon={createOutline} />
          </IonButton>
        </IonItem>
      </IonList>
      <MonthHeader label="Tags" paddingTop={sectionHeaderPaddingTop} color="medium" />
      <IonList style={actionListStyle}>
        {assignedTags.map((tag) => (
          <IonItem key={tag.id}>
            <IonLabel>{tag.name}</IonLabel>
            <IonButton
              slot="end"
              fill="clear"
              aria-label={`Remove ${tag.name}`}
              onClick={() => confirmRemoveTag(map, tag)}
            >
              <IonIcon slot="icon-only" icon={trashOutline} color="danger" />
            </IonButton>
          </IonItem>
        ))}
        <IonItem button detail={false} lines="none" onClick={() => promptAddTag(map)}>
          <IonIcon icon={addOutline} slot="start" color="primary" />
          <IonLabel color="primary">Add Tag</IonLabel>
        </IonItem>
      </IonList>
      <MonthHeader label="Image" paddingTop={sectionHeaderPaddingTop} color="medium" />
      <IonList style={actionListStyle}>
        <IonItem button disabled={uploading} onClick={() => promptImageUrl(map)}>
          <IonLabel>
            Hosted Image URL
            <p>
              {map.url?.startsWith("storage://map/") ? "Stored in Supabase" : map.url || "No image"}
            </p>
          </IonLabel>
        </IonItem>
        <IonItem button disabled={uploading || !map.id} onClick={() => imageInput.current?.click()}>
          <IonLabel>{uploading ? "Uploading…" : "Import Image to Supabase"}</IonLabel>
        </IonItem>
      </IonList>
      <input
        ref={imageInput}
        type="file"
        accept={MAP_IMAGE_TYPES.join(",")}
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) void importImage(file, map);
        }}
      />
      {onExportImage ? (
        <>
          <IonList style={actionListStyle}>
            <IonItem
              button
              detail={false}
              lines="none"
              onClick={() => {
                onDidDismiss();
                onExportImage();
              }}
            >
              <IonIcon icon={imageOutline} slot="start" color="primary" />
              <IonLabel color="primary">Export Image</IonLabel>
            </IonItem>
          </IonList>
        </>
      ) : null}
      {blockGroup(map, "Blocks", blocks, "block")}
      {blockGroup(map, "Faces", faces, "face")}
      {blockGroup(map, "Walkways", walkways, "walkway")}
    </>
  ) : null;

  return (
    <>
      <IonModal isOpen={isOpen} onDidDismiss={onDidDismiss}>
        <IonHeader>
          <IonToolbar>
            <IonTitle>{map ? `Edit ${map.name}` : "Edit Map"}</IonTitle>
            <IonButtons slot="end">
              <IonButton onClick={onDidDismiss}>Close</IonButton>
            </IonButtons>
          </IonToolbar>
        </IonHeader>
        <IonContent>
          {!selectedMapKey ? (
            <IonItem lines="none">
              <IonNote color="medium">No map selected</IonNote>
            </IonItem>
          ) : isLoading && !map ? (
            <div style={{ display: "flex", justifyContent: "center", padding: "48px 16px" }}>
              <IonSpinner />
            </div>
          ) : error && !map ? (
            <IonItem lines="none">
              <IonNote color="danger">{error.message}</IonNote>
            </IonItem>
          ) : !map ? (
            <IonItem lines="none">
              <IonNote color="medium">The selected map is unavailable</IonNote>
            </IonItem>
          ) : (
            mapInputs
          )}
        </IonContent>
      </IonModal>
      <IonModal
        isOpen={colorBlock !== null}
        onDidDismiss={() => setColorBlock(null)}
        initialBreakpoint={0.5}
        breakpoints={[0, 0.5]}
      >
        <IonHeader>
          <IonToolbar>
            <IonTitle>{colorBlock ? `${blockTypeLabel(colorBlock)} Color` : "Color"}</IonTitle>
            <IonButtons slot="end">
              <IonButton onClick={() => setColorBlock(null)}>Close</IonButton>
            </IonButtons>
          </IonToolbar>
        </IonHeader>
        <IonContent>
          <IonList style={actionListStyle}>
            <IonItem button detail={false} lines="none" onClick={() => selectBlockColor(undefined)}>
              <span
                slot="start"
                style={{
                  display: "block",
                  width: 28,
                  height: 28,
                  borderRadius: "50%",
                  background: MAP_BLOCK_COLOR,
                  border: "1px solid rgba(0, 0, 0, 0.25)",
                }}
              />
              <IonLabel>Default</IonLabel>
            </IonItem>
          </IonList>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 14, padding: "0 16px 24px" }}>
            {MAP_EDIT_MULTICOLOR_PALETTE.map((color) => (
              <button
                key={color}
                type="button"
                aria-label={color}
                onClick={() => selectBlockColor(color)}
                style={{
                  width: 40,
                  height: 40,
                  padding: 0,
                  borderRadius: "50%",
                  border:
                    colorBlock?.color === color
                      ? "3px solid var(--ion-text-color, #000)"
                      : "1px solid rgba(0, 0, 0, 0.25)",
                  background: color,
                  cursor: "pointer",
                }}
              />
            ))}
          </div>
        </IonContent>
      </IonModal>
    </>
  );
}
