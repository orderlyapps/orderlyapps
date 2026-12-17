import { beforeEach, expect, test, vi } from "vite-plus/test";
import { fetchCleaningEntries } from "../src/feature/cleaning/collections/fetch-cleaning-entries.ts";

const { query, cutoff } = vi.hoisted(() => {
  const query = {
    from: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),
    gte: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    or: vi.fn().mockReturnThis(),
    range: vi.fn(),
  };
  return { query, cutoff: vi.fn(() => "2026-03-16") };
});
vi.mock("../src/database/supabase/context.ts", () => ({ getSupabase: () => query }));
vi.mock("../src/database/supabase/recent-weeks-cutoff.ts", () => ({ recentWeeksCutoff: cutoff }));

beforeEach(() => vi.clearAllMocks());

for (const table of ["clean_major", "clean_minor"] as const) {
  test(`${table} fetches all pages in composite-key order`, async () => {
    const rows = Array.from({ length: 1001 }, (_, i) => ({
      week_id: "2026-12-14",
      congregation_id: `congregation-${i}`,
      group_id: `group-${i}`,
    }));
    query.range
      .mockResolvedValueOnce({ data: rows.slice(0, 1000), error: null })
      .mockResolvedValueOnce({ data: rows.slice(1000), error: null });
    expect(await fetchCleaningEntries(table)).toEqual(rows);
    expect(query.from).toHaveBeenCalledWith(table);
    expect(query.range.mock.calls).toEqual([
      [0, 999],
      [0, 999],
    ]);
    expect(query.order.mock.calls).toEqual([
      ["week_id", { ascending: true }],
      ["congregation_id", { ascending: true }],
      ["week_id", { ascending: true }],
      ["congregation_id", { ascending: true }],
    ]);
    expect(query.or).toHaveBeenCalledExactlyOnceWith(
      "week_id.gt.2026-12-14,and(week_id.eq.2026-12-14,congregation_id.gt.congregation-999)",
    );
    expect(cutoff).toHaveBeenCalledTimes(1);
    expect(query.gte.mock.calls).toEqual([
      ["week_id", "2026-03-16"],
      ["week_id", "2026-03-16"],
    ]);
  });

  test(`${table} does not skip the last assignment when an earlier row is deleted`, async () => {
    const rows = Array.from({ length: 1001 }, (_, i) => ({
      week_id: i < 1000 ? "2026-12-14" : "2026-12-21",
      congregation_id: `00000000-0000-0000-0000-${String(i).padStart(12, "0")}`,
      group_id: "10000000-0000-0000-0000-000000000001",
    }));
    const boundary = rows[999]!;
    let remaining = [...rows];
    query.range
      .mockImplementationOnce((from: number, to: number) => {
        const data = remaining.slice(from, to + 1);
        remaining = remaining.slice(1);
        return Promise.resolve({ data, error: null });
      })
      .mockImplementationOnce((from: number, to: number) => {
        const data = query.or.mock.calls.length
          ? remaining.filter(
              (row) =>
                row.week_id > boundary.week_id ||
                (row.week_id === boundary.week_id &&
                  row.congregation_id > boundary.congregation_id),
            )
          : remaining;
        return Promise.resolve({ data: data.slice(from, to + 1), error: null });
      });
    const result = await fetchCleaningEntries(table);
    expect(result).toEqual(rows);
    expect(query.or).toHaveBeenCalledWith(
      `week_id.gt.${boundary.week_id},and(week_id.eq.${boundary.week_id},congregation_id.gt.${boundary.congregation_id})`,
    );
  });

  test(`${table} handles an exact page boundary`, async () => {
    const rows = Array.from({ length: 1000 }, () => ({ week_id: "2026-12-14" }));
    query.range
      .mockResolvedValueOnce({ data: rows, error: null })
      .mockResolvedValueOnce({ data: [], error: null });
    expect(await fetchCleaningEntries(table)).toEqual(rows);
    expect(query.range).toHaveBeenCalledTimes(2);
  });

  test(`${table} returns an empty schedule`, async () => {
    query.range.mockResolvedValueOnce({ data: [], error: null });
    expect(await fetchCleaningEntries(table)).toEqual([]);
    expect(query.range).toHaveBeenCalledTimes(1);
  });

  test(`${table} rejects rather than caching partial results on a later page failure`, async () => {
    const error = { message: "request failed" };
    query.range
      .mockResolvedValueOnce({ data: Array(1000).fill({}), error: null })
      .mockResolvedValueOnce({ data: null, error });
    await expect(fetchCleaningEntries(table)).rejects.toBe(error);
  });
}
