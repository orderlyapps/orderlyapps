import type { Publisher } from "@amodeo/proclaimer/feature/publisher";
import type { GenderFilter } from "../../midweek-publisher-selector/hooks/use-selector-settings/use-selector-settings.ts";
import type { ParticipationType } from "../../midweek-publisher-selector/utils/participation-type-map.ts";

export function eligiblePublishers(
  publishers: Publisher[],
  participation_types: Map<string, Set<ParticipationType>>,
  participation_type: ParticipationType,
  gender: GenderFilter | null,
  match_reference?: Publisher | null,
): Publisher[] {
  return publishers.filter((publisher) => {
    if (publisher.archived_at) return false;
    if (!publisher.id || !participation_types.get(publisher.id)?.has(participation_type)) {
      return false;
    }

    if (gender === "match") {
      if (!match_reference || (!match_reference.gender && !match_reference.family_id)) {
        return true;
      }
      const same_gender = !!match_reference.gender && publisher.gender === match_reference.gender;
      const same_family =
        !!match_reference.family_id && publisher.family_id === match_reference.family_id;
      return same_gender || same_family;
    }

    if (gender && gender !== "all" && publisher.gender !== gender) return false;
    return true;
  });
}
