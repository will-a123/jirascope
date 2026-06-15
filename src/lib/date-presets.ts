import type { DateRange } from "./types";

export type DatePreset = "custom" | "today" | "yesterday" | "last7" | "last14" | "last30";

export const DATE_PRESETS: { id: DatePreset; label: string }[] = [
  { id: "custom", label: "Custom" },
  { id: "today", label: "Today" },
  { id: "yesterday", label: "Yesterday" },
  { id: "last7", label: "Last 7 days" },
  { id: "last14", label: "Last 14 days" },
  { id: "last30", label: "Last 30 days" },
];

function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
}

function endOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
}

function addDays(d: Date, n: number): Date {
  const r = new Date(d);
  r.setDate(r.getDate() + n);
  return r;
}

// Resolve a preset (relative to `now`, in local time) or custom dates into an
// absolute DateRange. Relative presets are recomputed on every call, so a saved
// "last 7 days" query reruns as a rolling window.
export function resolveRange(
  preset: DatePreset,
  custom: { start: string; end: string },
  now: Date = new Date(),
): DateRange {
  switch (preset) {
    case "today":
      return { start: startOfDay(now).toISOString(), end: endOfDay(now).toISOString() };
    case "yesterday": {
      const y = addDays(now, -1);
      return { start: startOfDay(y).toISOString(), end: endOfDay(y).toISOString() };
    }
    case "last7":
      return { start: startOfDay(addDays(now, -6)).toISOString(), end: endOfDay(now).toISOString() };
    case "last14":
      return { start: startOfDay(addDays(now, -13)).toISOString(), end: endOfDay(now).toISOString() };
    case "last30":
      return { start: startOfDay(addDays(now, -29)).toISOString(), end: endOfDay(now).toISOString() };
    case "custom":
    default:
      return {
        start: new Date(custom.start + "T00:00:00.000").toISOString(),
        end: new Date(custom.end + "T23:59:59.999").toISOString(),
      };
  }
}
