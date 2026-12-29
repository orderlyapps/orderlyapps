import type { Publisher } from "../../../../../../../publisher/schemas/publisher.ts";
import { getPublisherDisplayName } from "../../../../../../../publisher/utils/publisher-name.ts";
import type { PublisherStats } from "../../midweek-publisher-selector/hooks/use-publisher-stats/use-publisher-stats.ts";
import type { MidweekSortBy } from "../../midweek-publisher-selector/hooks/use-selector-settings/use-selector-settings.ts";

export function sortPublishers(
  publishers: Publisher[],
  stats: Map<string, PublisherStats>,
  sort_by: MidweekSortBy = "any",
): Publisher[] {
  const stat_key = sort_by === "same_type" ? "weeks_away_same_type" : "weeks_away_closest";
  return [...publishers].sort((a, b) => {
    const va = (a.id ? stats.get(a.id)?.[stat_key] : null) ?? -1;
    const vb = (b.id ? stats.get(b.id)?.[stat_key] : null) ?? -1;

    if (va === -1 && vb === -1)
      return getPublisherDisplayName(a).localeCompare(getPublisherDisplayName(b));
    if (va === -1) return -1;
    if (vb === -1) return 1;
    if (vb !== va) return vb - va;
    return getPublisherDisplayName(a).localeCompare(getPublisherDisplayName(b));
  });
}
