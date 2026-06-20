"use client";

import type { TicketViewModel, DateRange } from "@/lib/types";
import { statusBlocks, positionPct, statusColor } from "@/lib/swimlane";
import { Linkified } from "./Linkified";
import { Badge } from "@/components/ui/badge";

interface Props {
  vm: TicketViewModel;
  range: DateRange;
  statusColors?: Record<string, string>;
}

export function TicketDetail({ vm, range, statusColors }: Props) {
  if (vm.error) {
    return <div className="p-4 text-sm text-destructive">{vm.key}: {vm.error}</div>;
  }
  const url = vm.browseUrl;
  return (
    <div className="mt-4 max-h-[50vh] overflow-y-auto rounded-lg border bg-card p-4 shadow-sm">
      <h3 className="mb-1 text-base font-semibold">
        {url ? (
          <a href={url} target="_blank" rel="noopener noreferrer" className="text-primary underline-offset-2 hover:underline">{vm.key}</a>
        ) : (
          vm.key
        )}{" "}
        — {vm.summary}
      </h3>
      <div className="mb-3 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <span>Created {vm.created}</span>
        <span>· now {vm.currentAssignee ?? "Unassigned"}</span>
        {vm.issueType && <Badge variant="secondary">{vm.issueType}</Badge>}
        {vm.priority && <Badge variant="outline">{vm.priority}</Badge>}
      </div>

      <div style={{ position: "relative", height: 56, marginBottom: 16 }}>
        {statusBlocks(vm, range).map((b, i) => {
          const left = positionPct(b.start, range);
          const width = positionPct(b.end, range) - left;
          const change = vm.statusChanges.find((c) => c.at === b.start);
          const assignee = vm.assigneeTimeline.find(
            (a) => Date.parse(a.start) <= Date.parse(b.start) && Date.parse(a.end) >= Date.parse(b.end),
          )?.assignee;
          return (
            <div
              key={i}
              title={`${b.status ?? "?"} ${b.start} → ${b.end}`}
              style={{
                position: "absolute", left: `${left}%`, width: `${width}%`, top: 0, height: 50,
                background: statusColor(b.status, statusColors), color: "#fff", borderRadius: 5, padding: "0 8px",
                boxSizing: "border-box", display: "flex", flexDirection: "column", justifyContent: "center", overflow: "hidden",
              }}
            >
              <span style={{ fontWeight: 700, fontSize: 12, whiteSpace: "nowrap" }}>{b.status}</span>
              <span style={{ fontSize: 10, whiteSpace: "nowrap" }}>
                {change ? `✎ ${change.by}` : "✎ —"}{assignee ? ` · @${assignee}` : ""}
              </span>
            </div>
          );
        })}
      </div>

      <ul className="ml-4 list-disc text-sm">
        {vm.statusChanges.map((c, i) => (
          <li key={i}>{c.at}: {c.from ?? "?"} → {c.to} (by {c.by})</li>
        ))}
        {vm.statusChanges.length === 0 && <li className="text-muted-foreground">No status changes in range</li>}
      </ul>

      {vm.commentSummary && (
        <p className="mt-3 italic text-foreground">{vm.commentSummary}</p>
      )}
      {vm.comments.length > 0 && (
        <details className="mt-2">
          <summary className="cursor-pointer text-xs text-muted-foreground">Raw comments ({vm.comments.length})</summary>
          <ul className="mt-1 space-y-1 text-xs">
            {vm.comments.map((c, i) => (
              <li key={i}><strong>{c.author}</strong> ({c.created}): <Linkified text={c.body} /></li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
