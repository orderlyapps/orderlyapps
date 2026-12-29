import { useEffect, useRef, useState } from "react";
import {
  IonHeader,
  IonToolbar,
  IonTitle,
  IonContent,
  IonList,
  IonItem,
  IonLabel,
  IonButtons,
  IonSearchbar,
  IonSpinner,
  IonAlert,
  IonToast,
  IonIcon,
} from "@ionic/react";
import { addOutline, swapHorizontalOutline } from "ionicons/icons";
import { useLiveQuery } from "@tanstack/react-db";
import { ResponsiveModal } from "@amodeo/proclaimer/ui/components/display/responsive-modal/ResponsiveModal";
import { CloseIconButton } from "@amodeo/proclaimer/ui/components/inputs/button/icon/close/CloseIconButton";
import { streetCollection, suburbCollection } from "@amodeo/proclaimer/feature/territory";
import { searchStreets } from "@amodeo/proclaimer/ui/vendor/mapbox/search-streets";
import { getStoredCongregation } from "@amodeo/proclaimer/feature/congregation";
import type { MapboxGeocodingFeature } from "@amodeo/proclaimer/ui/vendor/mapbox/types";
import type { Street } from "@amodeo/proclaimer/feature/territory";
import type { Suburb } from "@amodeo/proclaimer/feature/territory";

type AddStreetModalProps = {
  isOpen: boolean;
  onDidDismiss: () => void;
  onAdded: (street: Street) => void;
  suburb: Suburb | undefined;
  onSuburbSelect: (suburb: Suburb) => void;
};

export function AddStreetModal({
  isOpen,
  onDidDismiss,
  onAdded,
  suburb,
  onSuburbSelect,
}: AddStreetModalProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<MapboxGeocodingFeature[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [selectedStreet, setSelectedStreet] = useState<MapboxGeocodingFeature | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [suburbOverride, setSuburbOverride] = useState<Suburb | null>(null);
  const searchSeq = useRef(0);

  const { data: suburbs } = useLiveQuery((q) => q.from({ suburb: suburbCollection }));

  const activeSuburb = suburbOverride ?? suburb;

  useEffect(() => {
    setSuburbOverride(null);
  }, [suburb?.id]);

  const suburbByName = new Map(
    (suburbs ?? []).map((s) => [s.name.trim().toLowerCase(), s] as const),
  );

  function normalizeName(name: string | undefined): string {
    return name?.trim().toLowerCase() ?? "";
  }

  function findSuburbFor(feature: MapboxGeocodingFeature): Suburb | undefined {
    const placeName = feature.properties.context.place?.name;
    if (!placeName) return undefined;
    return suburbByName.get(normalizeName(placeName));
  }

  async function runSearch(query: string, forSuburb: Suburb | undefined) {
    const seq = ++searchSeq.current;
    if (!query.trim() || !forSuburb?.bbox || forSuburb.bbox.length < 4) {
      setSearchResults([]);
      setIsSearching(false);
      return;
    }
    setIsSearching(true);
    try {
      const bbox = forSuburb.bbox as [number, number, number, number];
      const results = await searchStreets(query, bbox);
      if (seq === searchSeq.current) setSearchResults(results);
    } catch (error) {
      console.error("Error searching streets:", error);
      if (seq === searchSeq.current) setSearchResults([]);
    } finally {
      if (seq === searchSeq.current) setIsSearching(false);
    }
  }

  function handleSearch(query: string) {
    setSearchQuery(query);
    void runSearch(query, activeSuburb);
  }

  function handleSuggestionSelect(suggestedSuburb: Suburb) {
    setSuburbOverride(suggestedSuburb);
    onSuburbSelect(suggestedSuburb);
    setSelectedStreet(null);
    setSearchResults([]);
    void runSearch(searchQuery, suggestedSuburb);
  }

  async function handleConfirm() {
    if (!selectedStreet || !activeSuburb?.id) return;
    const congregationId = getStoredCongregation()?.id;
    if (!congregationId) {
      setErrorMessage("No congregation selected");
      setSelectedStreet(null);
      return;
    }
    try {
      const newStreet: Street = {
        id: crypto.randomUUID(),
        congregation_id: congregationId,
        suburb_id: activeSuburb.id,
        name: selectedStreet.properties.name,
        coordinates: Array.from(selectedStreet.geometry.coordinates),
      };
      const tx = streetCollection.insert(newStreet);
      await tx.isPersisted.promise;
      setSelectedStreet(null);
      handleClose();
      onAdded(newStreet);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (message.includes("street_congregation_id_name_suburb_id_key")) {
        void streetCollection.utils.refetch();
        setErrorMessage("This street has already been added");
      } else {
        setErrorMessage(message);
      }
      setSelectedStreet(null);
    }
  }

  function handleClose() {
    searchSeq.current++;
    setSearchQuery("");
    setSearchResults([]);
    setIsSearching(false);
    setSelectedStreet(null);
    setSuburbOverride(null);
    onDidDismiss();
  }

  const activeSuburbName = normalizeName(activeSuburb?.name);
  const matchedResults = activeSuburb
    ? searchResults.filter(
        (s) => normalizeName(s.properties.context.place?.name) === activeSuburbName,
      )
    : [];
  const unmatchedResults = activeSuburb
    ? searchResults.filter(
        (s) => normalizeName(s.properties.context.place?.name) !== activeSuburbName,
      )
    : [];
  const hasSelectableSuggestion = unmatchedResults.some((s) => !!findSuburbFor(s));

  return (
    <ResponsiveModal isOpen={isOpen} onDidDismiss={handleClose}>
      <IonHeader>
        <IonToolbar>
          <IonTitle>Add New Street</IonTitle>
          <IonButtons slot="end">
            <CloseIconButton on_click={handleClose} skip_confirmation />
          </IonButtons>
        </IonToolbar>
        <IonToolbar>
          <IonSearchbar
            value={searchQuery}
            onIonInput={(e) => handleSearch(e.detail.value ?? "")}
            placeholder="Search for a street..."
            debounce={500}
          />
        </IonToolbar>
      </IonHeader>
      <IonContent>
        {!activeSuburb && (
          <div className="ion-padding ion-text-center">
            <IonLabel color="medium">Please select a suburb first</IonLabel>
          </div>
        )}
        {activeSuburb && isSearching && (
          <div className="ion-padding ion-text-center">
            <IonSpinner />
          </div>
        )}
        {activeSuburb && !isSearching && matchedResults.length > 0 && (
          <IonList>
            {matchedResults.map((street) => (
              <IonItem
                key={street.id}
                button
                detail={false}
                onClick={() => setSelectedStreet(street)}
              >
                <IonLabel>{street.properties.name}</IonLabel>
                <IonIcon icon={addOutline} slot="end" color="primary" />
              </IonItem>
            ))}
          </IonList>
        )}
        {activeSuburb && !isSearching && unmatchedResults.length > 0 && (
          <IonList>
            <IonItem lines="none">
              <IonLabel color="medium">If you are looking for...</IonLabel>
            </IonItem>
            {unmatchedResults.map((street) => {
              const suggestedSuburb = findSuburbFor(street);
              return (
                <IonItem
                  key={street.id}
                  lines="none"
                  button={!!suggestedSuburb}
                  detail={false}
                  onClick={
                    suggestedSuburb ? () => handleSuggestionSelect(suggestedSuburb) : undefined
                  }
                >
                  <IonLabel color={suggestedSuburb ? "primary" : undefined}>
                    <strong>{street.properties.name}</strong>,{" "}
                    <strong>{street.properties.context.place?.name}</strong>
                  </IonLabel>
                  {suggestedSuburb && (
                    <IonIcon icon={swapHorizontalOutline} slot="end" color="primary" />
                  )}
                </IonItem>
              );
            })}
            <IonItem lines="none">
              <IonLabel color="medium" slot="end">
                {hasSelectableSuggestion
                  ? "...tap a suggestion to switch suburb"
                  : "...try selecting another suburb"}
              </IonLabel>
            </IonItem>
          </IonList>
        )}
        {activeSuburb && !isSearching && searchQuery && searchResults.length === 0 && (
          <div className="ion-padding ion-text-center">
            <IonLabel color="medium">No matches found</IonLabel>
          </div>
        )}
        {activeSuburb && !searchQuery && (
          <div className="ion-padding ion-text-center">
            <IonLabel color="medium">Search for a street to add</IonLabel>
          </div>
        )}
      </IonContent>
      <IonAlert
        isOpen={!!selectedStreet}
        header="Add New Street"
        message={
          selectedStreet && activeSuburb
            ? `Add "${selectedStreet.properties.name}" to ${activeSuburb.name}?`
            : ""
        }
        buttons={[
          { text: "Cancel", role: "cancel", handler: () => setSelectedStreet(null) },
          { text: "Add", role: "confirm", handler: handleConfirm },
        ]}
        onDidDismiss={() => setSelectedStreet(null)}
      />
      <IonToast
        isOpen={!!errorMessage}
        message={errorMessage ?? ""}
        duration={3000}
        color="danger"
        position="bottom"
        onDidDismiss={() => setErrorMessage(null)}
      />
    </ResponsiveModal>
  );
}
