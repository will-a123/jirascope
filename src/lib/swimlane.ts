import type { TicketViewModel, DateRange } from "./types";

const ms = (iso: string): number => Date.parse(iso);

export interface StatusBlock {
  status: string | null;
  start: string;
  end: string;
}

export function statusBlocks(vm: TicketViewModel, range: DateRange): StatusBlock[] {
  // If the ticket was created inside the range, start its timeline at the
  // create date rather than the range start (no bar before the ticket existed).
  const firstAt = ms(vm.created) > ms(range.start) ? vm.created : range.start;
  const points: { at: string; status: string | null }[] = [
    { at: firstAt, status: vm.statusAtStart },
    ...vm.statusChanges.map((c) => ({ at: c.at, status: c.to })),
  ];
  const blocks: StatusBlock[] = [];
  for (let i = 0; i < points.length; i++) {
    const start = points[i].at;
    const end = i + 1 < points.length ? points[i + 1].at : range.end;
    blocks.push({ status: points[i].status, start, end });
  }
  return blocks;
}

export function positionPct(iso: string, range: DateRange): number {
  const span = ms(range.end) - ms(range.start);
  if (span <= 0) return 0;
  return ((ms(iso) - ms(range.start)) / span) * 100;
}

// Widely-spaced hues so adjacent lifecycle states never look alike.
const PALETTE: Record<string, string> = {
  new: "#00b8d9", // cyan
  "to do": "#5e6c84", // slate grey
  todo: "#5e6c84",
  open: "#5e6c84",
  backlog: "#403294", // deep indigo
  "in progress": "#2684ff", // blue
  "in review": "#8777d9", // violet
  qa: "#ffab00", // amber
  blocked: "#bf2600", // dark red
  reopened: "#e91e63", // magenta
  done: "#36b37e", // green
  closed: "#36b37e",
  resolved: "#36b37e",
};

export function statusColor(status: string | null, overrides?: Record<string, string>): string {
  if (!status) return "#505f79";
  const key = status.toLowerCase();
  if (overrides && overrides[key]) return overrides[key];
  if (PALETTE[key]) return PALETTE[key];
  let h = 0;
  for (let i = 0; i < status.length; i++) h = (h * 31 + status.charCodeAt(i)) % 360;
  return `hsl(${h}, 45%, 50%)`;
}
