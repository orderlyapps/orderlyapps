import type { Publisher } from "@amodeo/proclaimer/feature/publisher";
import { getPublisherDisplayName } from "../../publisher/utils/publisher-name.ts";
import type { EventRow } from "../schemas/event.ts";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Display name for a circuit visit's overseer. `event.name` stores the
 * overseer publisher id (or a literal name for older rows); unresolved
 * UUIDs yield undefined so callers don't print a raw id. */
export function circuitVisitOverseerName(
  event: EventRow,
  publishers: readonly Publisher[],
): string | undefined {
  const raw = event.name.trim();
  if (!raw) {
    return undefined;
  }
  const publisher = publishers.find((p) => p.id === raw);
  if (publisher) {
    return getPublisherDisplayName(publisher, "first_last").trim() || undefined;
  }
  return UUID_PATTERN.test(raw) ? undefined : raw;
}
