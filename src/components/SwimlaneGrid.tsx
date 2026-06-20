"use client";

import type { TicketViewModel, DateRange } from "@/lib/types";
import { statusBlocks, positionPct, statusColor } from "@/lib/swimlane";
import { Badge } from "@/components/ui/badge";
import { HoverCard, HoverCardTrigger, HoverCardContent } from "@/components/ui/hover-card";

interface Props {
  tickets: TicketViewModel[];
  range: DateRange;
  selectedKey: string | null;
  onSelect: (key: string | null) => void;
  statusColors?: Record<string, string>;
  maxHeight?: string;
}

function dayTicks(range: DateRange): string[] {
  const out: string[] = [];
  const start = new Date(range.start);
  const end = new Date(range.end);
  const d = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate()));
  while (d.getTime() <= end.getTime()) {
    out.push(`${d.getUTCMonth() + 1}/${d.getUTCDate()}`);
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return out;
}

export function SwimlaneGrid({ tickets, range, selectedKey, onSelect, statusColors, maxHeight = "70vh" }: Props) {
  const ticks = dayTicks(range);
  return (
    <div className="overflow-auto rounded-lg border bg-card text-sm shadow-sm" style={{ maxHeight }}>
      <div className="z-30 flex bg-card" style={{ position: "sticky", top: 0 }} data-testid="date-header">
        <div className="z-40 w-56 shrink-0 border-r border-b-2 bg-card p-1.5 font-bold" style={{ position: "sticky", left: 0 }}>
          Ticket
        </div>
        <div className="flex flex-1 border-b-2">
          {ticks.map((t, i) => (
            <div key={i} className="flex-1 py-1 text-center text-[10px] text-muted-foreground">{t}</div>
          ))}
        </div>
      </div>

      {tickets.map((vm) => (
        <div
          key={vm.key}
          className={`flex cursor-pointer border-b ${selectedKey === vm.key ? "bg-accent" : ""}`}
          onClick={() => onSelect(selectedKey === vm.key ? null : vm.key)}
        >
          <div
            data-testid={`gutter-${vm.key}`}
            className="z-20 w-56 shrink-0 border-r bg-card p-2"
            style={{ position: "sticky", left: 0 }}
          >
            <HoverCard>
              <HoverCardTrigger render={<div className="cursor-default" />}>
                <div className="flex items-center gap-1 font-bold text-primary">
                  {vm.key}
                  {vm.browseUrl && (
                    <a
                      href={vm.browseUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      aria-label={`Open ${vm.key} in Jira`}
                      title={`Open ${vm.key} in Jira`}
                      className="text-xs no-underline"
                    >
                      ↗
                    </a>
                  )}
                </div>
                <div className="truncate text-foreground">{vm.summary || (vm.error ? "—" : "")}</div>
                {!vm.error && (vm.issueType || vm.priority) && (
                  <div className="mt-0.5 flex flex-wrap gap-1">
                    {vm.issueType && <Badge variant="secondary" className="px-1 py-0 text-[10px]">{vm.issueType}</Badge>}
                    {vm.priority && <Badge variant="outline" className="px-1 py-0 text-[10px]">{vm.priority}</Badge>}
                  </div>
                )}
                {vm.error ? (
                  <div className="text-xs text-destructive">{vm.error}</div>
                ) : (
                  <div className="text-xs text-muted-foreground">
                    {vm.statusAtStart ?? "?"} → {vm.finalStatus ?? "?"} · {vm.currentAssignee ?? "Unassigned"}
                  </div>
                )}
              </HoverCardTrigger>
              {!vm.error && (
                <HoverCardContent className="w-80">
                  <div className="font-semibold text-primary">{vm.key}</div>
                  <div className="mt-0.5 text-sm font-medium">{vm.summary}</div>
                  {vm.description ? (
                    <p className="mt-2 line-clamp-6 text-xs whitespace-pre-wrap text-muted-foreground">{vm.description}</p>
                  ) : (
                    <p className="mt-2 text-xs text-muted-foreground italic">No description</p>
                  )}
                </HoverCardContent>
              )}
            </HoverCard>
          </div>
          <div className="relative min-h-13 flex-1">
            {!vm.error &&
              statusBlocks(vm, range).map((b, i) => {
                const left = positionPct(b.start, range);
                const width = positionPct(b.end, range) - left;
                const change = vm.statusChanges.find((c) => c.at === b.start);
                const assignee = vm.assigneeTimeline.find(
                  (a) => Date.parse(a.start) <= Date.parse(b.start) && Date.parse(a.end) >= Date.parse(b.end),
                )?.assignee;
                return (
                  <div
                    key={i}
                    title={`${b.status ?? "?"}\nchanged by: ${change?.by ?? "—"}\nassignee: ${assignee ?? "Unassigned"}\n${b.start} → ${b.end}`}
                    className="absolute top-1 flex h-11 flex-col justify-center overflow-hidden rounded px-1.5 text-white"
                    style={{ left: `${left}%`, width: `${width}%`, background: statusColor(b.status, statusColors) }}
                  >
                    <span className="truncate text-xs font-bold">{b.status}</span>
                    <span className="truncate text-[10px] opacity-90">
                      {change ? `✎ ${change.by}` : "✎ —"}{assignee ? ` · @${assignee}` : ""}
                    </span>
                  </div>
                );
              })}
          </div>
        </div>
      ))}
    </div>
  );
}
