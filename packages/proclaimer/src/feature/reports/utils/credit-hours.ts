import type { Report } from "../schemas/report.ts";

type CreditHours = NonNullable<Report["credit_hours"]>;

const CREDIT_HOUR_LABELS: Record<string, string> = {
  ldc: "LDC",
  bethel: "Bethel",
  hlc: "HLC",
  school: "School",
};

const CREDIT_HOUR_ORDER = ["ldc", "bethel", "hlc", "school"];

/**
 * Credit entries in display order — `["LDC 5 hrs", "Bethel 6 hrs"]`.
 * Known types come first; other keys follow in their stored order so no
 * recorded credit is hidden.
 */
export function creditHourLines(creditHours: CreditHours | null | undefined): string[] {
  if (creditHours == null) {
    return [];
  }
  const format = (key: string, hours: number) =>
    `${CREDIT_HOUR_LABELS[key] ?? key} ${hours} ${hours === 1 ? "hr" : "hrs"}`;
  const lines: string[] = [];
  const seen = new Set<string>();
  for (const key of CREDIT_HOUR_ORDER) {
    const hours = creditHours[key as keyof CreditHours];
    if (typeof hours === "number" && hours > 0) {
      lines.push(format(key, hours));
      seen.add(key);
    }
  }
  for (const [key, hours] of Object.entries(creditHours)) {
    if (!seen.has(key) && typeof hours === "number" && hours > 0) {
      lines.push(format(key, hours));
    }
  }
  return lines;
}
