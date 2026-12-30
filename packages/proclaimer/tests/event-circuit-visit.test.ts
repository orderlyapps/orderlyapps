import { expect, test } from "vite-plus/test";
import type { Publisher } from "../src/feature/publisher/schemas/publisher.ts";
import type { EventRow } from "../src/feature/event/schemas/event.ts";
import { circuitVisitOverseerName } from "../src/feature/event/utils/circuit-visit.ts";

const OVERSEER_ID = "123e4567-e89b-42d3-a456-426614174000";

function visit(name: string): EventRow {
  return {
    id: "00000000-0000-0000-0000-000000000000",
    congregation_id: "00000000-0000-0000-0000-000000000000",
    name,
    description: "",
    address: "",
    coordinates: null,
    all_day: true,
    start_date: "2025-11-03",
    start_time: null,
    end_date: "2025-11-09",
    end_time: null,
    type: "circuit_visit",
    details: null,
  };
}

const overseer = {
  id: OVERSEER_ID,
  first_name: "Jane",
  last_name: "Doe",
  display_name: null,
} as Publisher;

test("resolves publisher id to display name", () => {
  expect(circuitVisitOverseerName(visit(OVERSEER_ID), [overseer])).toBe("Jane Doe");
});

test("returns literal non-uuid names as-is", () => {
  expect(circuitVisitOverseerName(visit("Circuit Overseer"), [])).toBe("Circuit Overseer");
});

test("hides unresolved uuids", () => {
  expect(circuitVisitOverseerName(visit(OVERSEER_ID), [])).toBeUndefined();
});
