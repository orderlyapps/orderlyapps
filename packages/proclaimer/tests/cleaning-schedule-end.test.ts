import { format } from "date-fns";
import { expect, test } from "vite-plus/test";
import { getCleaningScheduleEnd } from "../src/feature/cleaning/utils/getCleaningScheduleEnd.ts";

test("extends into next year when fewer than six months remain", () => {
  expect(format(getCleaningScheduleEnd(new Date(2026, 11, 25)), "yyyy-MM-dd")).toBe("2027-06-25");
});

test("keeps end of current year when it is at least six months away", () => {
  expect(format(getCleaningScheduleEnd(new Date(2026, 0, 15)), "yyyy-MM-dd")).toBe("2026-12-31");
});

test("keeps end of latest scheduled year", () => {
  expect(format(getCleaningScheduleEnd(new Date(2026, 11, 25), "2027-03-02"), "yyyy-MM-dd")).toBe(
    "2027-12-31",
  );
});
