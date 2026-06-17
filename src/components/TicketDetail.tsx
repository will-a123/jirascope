"use client";

import type { TicketViewModel, DateRange } from "@/lib/types";
import { statusBlocks, positionPct, statusColor } from "@/lib/swimlane";
import { Linkified } from "./Linkified";

interface Props {
  vm: TicketViewModel;
  range: DateRange;
}

export function TicketDetail({ vm, range }: Props) {
  if (vm.error) {
    return <div style={{ padding: 16, color: "#de350b" }}>{vm.key}: {vm.error}</div>;
  }
  const url = vm.browseUrl;
  return (
    <div style={{ padding: 16, borderTop: "2px solid #4c9aff", background: "#fafbfc", maxHeight: "50vh", overflowY: "auto" }}>
      <h3 style={{ margin: "0 0 4px" }}>
        {url ? (
          <a href={url} target="_blank" rel="noopener noreferrer">{vm.key}</a>
        ) : (
          vm.key
        )}{" "}
        — {vm.summary}
      </h3>
      <div style={{ color: "#6b778c", fontSize: 12, marginBottom: 12 }}>
        Created {vm.created} · now {vm.currentAssignee ?? "Unassigned"}
        {vm.issueType ? ` · ${vm.issueType}` : ""}
        {vm.priority ? ` · ${vm.priority}` : ""}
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
                background: statusColor(b.status), color: "#fff", borderRadius: 5, padding: "0 8px",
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

      <ul style={{ fontSize: 13, paddingLeft: 18 }}>
        {vm.statusChanges.map((c, i) => (
          <li key={i}>{c.at}: {c.from ?? "?"} → {c.to} (by {c.by})</li>
        ))}
        {vm.statusChanges.length === 0 && <li style={{ color: "#6b778c" }}>No status changes in range</li>}
      </ul>

      {vm.commentSummary && (
        <p style={{ fontStyle: "italic", color: "#172b4d" }}>{vm.commentSummary}</p>
      )}
      {vm.comments.length > 0 && (
        <details>
          <summary style={{ cursor: "pointer", fontSize: 12 }}>Raw comments ({vm.comments.length})</summary>
          <ul style={{ fontSize: 12 }}>
            {vm.comments.map((c, i) => (
              <li key={i}><strong>{c.author}</strong> ({c.created}): <Linkified text={c.body} /></li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
