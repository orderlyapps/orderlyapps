/**
 * Formats a 24-hour time string (HH:MM) into a 12-hour time string.
 * @param hhmm - Time string in HH:MM format
 * @param show_period - Whether to append AM/PM (defaults to true)
 * @returns Formatted time string (e.g. "7:30 PM" or "7:30")
 */
export function formatTime(hhmm: string, show_period = true): string {
  const [h, m] = hhmm.split(":").map(Number);
  const period = h >= 12 ? "PM" : "AM";
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, "0")}${show_period ? ` ${period}` : ""}`;
}
