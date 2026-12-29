import { format } from "date-fns";
import { expect, test } from "vite-plus/test";
import { getCleaningScheduleEnd } from "../src/feature/cleaning/utils/getCleaningScheduleEnd.ts";

test("returns end of the month three months ahead", () => {
  expect(format(getCleaningScheduleEnd(new Date(2026, 0, 15)), "yyyy-MM-dd")).toBe("2026-04-30");
});

test("handles year boundary", () => {
  expect(format(getCleaningScheduleEnd(new Date(2026, 11, 25)), "yyyy-MM-dd")).toBe("2027-03-31");
});
