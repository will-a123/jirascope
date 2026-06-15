import type { TicketViewModel, DateRange } from "./types";

const ms = (iso: string): number => Date.parse(iso);

export interface StatusBlock {
  status: string | null;
  start: string;
  end: string;
}

export function statusBlocks(vm: TicketViewModel, range: DateRange): StatusBlock[] {
  const points: { at: string; status: string | null }[] = [
    { at: range.start, status: vm.statusAtStart },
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

const PALETTE: Record<string, string> = {
  todo: "#8993a4",
  "in progress": "#4c9aff",
  "in review": "#a368ff",
  qa: "#ffab00",
  reopened: "#ff5630",
  done: "#36b37e",
};

export function statusColor(status: string | null): string {
  if (!status) return "#505f79";
  const key = status.toLowerCase();
  if (PALETTE[key]) return PALETTE[key];
  let h = 0;
  for (let i = 0; i < status.length; i++) h = (h * 31 + status.charCodeAt(i)) % 360;
  return `hsl(${h}, 45%, 50%)`;
}
