import { expect, test } from "vite-plus/test";
import type { EventRow } from "../src/feature/event/schemas/event.ts";
import { isMemorialOnMidweek, isMemorialOnWeekend } from "../src/feature/event/utils/memorial.ts";

function event(start_date: string, type: EventRow["type"] = "memorial"): EventRow {
  return {
    id: "00000000-0000-0000-0000-000000000000",
    congregation_id: "00000000-0000-0000-0000-000000000000",
    name: "",
    description: "",
    address: "",
    coordinates: null,
    all_day: true,
    start_date,
    start_time: null,
    end_date: null,
    end_time: null,
    type,
    details: null,
  };
}

test("isMemorialOnMidweek matches weekday memorials only", () => {
  // 2025-11-05 is a Wednesday, 2025-11-08 a Saturday, 2025-11-09 a Sunday.
  expect(isMemorialOnMidweek(event("2025-11-05"))).toBe(true);
  expect(isMemorialOnMidweek(event("2025-11-08"))).toBe(false);
  expect(isMemorialOnMidweek(event("2025-11-09"))).toBe(false);
  expect(isMemorialOnMidweek(event("2025-11-05", "circuit_assembly"))).toBe(false);
});

test("isMemorialOnWeekend matches Saturday and Sunday memorials only", () => {
  expect(isMemorialOnWeekend(event("2025-11-08"))).toBe(true);
  expect(isMemorialOnWeekend(event("2025-11-09"))).toBe(true);
  expect(isMemorialOnWeekend(event("2025-11-05"))).toBe(false);
  expect(isMemorialOnWeekend(event("2025-11-08", "convention"))).toBe(false);
});
