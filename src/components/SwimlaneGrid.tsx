"use client";

import type { TicketViewModel, DateRange } from "@/lib/types";
import { statusBlocks, positionPct, statusColor } from "@/lib/swimlane";

interface Props {
  tickets: TicketViewModel[];
  range: DateRange;
  selectedKey: string | null;
  onSelect: (key: string | null) => void;
  maxHeight?: string;
}

const GUTTER = 230;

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

export function SwimlaneGrid({ tickets, range, selectedKey, onSelect, maxHeight = "70vh" }: Props) {
  const ticks = dayTicks(range);
  return (
    <div className="overflow-auto rounded-lg border bg-card text-[13px] shadow-sm" style={{ maxHeight }}>
      <div className="bg-card" style={{ display: "flex", position: "sticky", top: 0, zIndex: 3 }} data-testid="date-header">
        <div style={{ flex: `0 0 ${GUTTER}px`, position: "sticky", left: 0, zIndex: 4, background: "#fff", borderBottom: "1px solid #444", borderRight: "1px solid #eee", padding: 6, fontWeight: 700 }}>
          Ticket
        </div>
        <div style={{ position: "relative", flex: 1, borderBottom: "1px solid #444", display: "flex" }}>
          {ticks.map((t, i) => (
            <div key={i} style={{ flex: 1, textAlign: "center", fontSize: 10, color: "#6b778c", padding: "4px 0" }}>{t}</div>
          ))}
        </div>
      </div>

      {tickets.map((vm) => (
        <div
          key={vm.key}
          style={{ display: "flex", borderBottom: "1px solid #eee", cursor: "pointer", background: selectedKey === vm.key ? "#e9f2ff" : undefined }}
          onClick={() => onSelect(selectedKey === vm.key ? null : vm.key)}
        >
          <div
            data-testid={`gutter-${vm.key}`}
            style={{ flex: `0 0 ${GUTTER}px`, position: "sticky", left: 0, zIndex: 2, background: "#fff", borderRight: "1px solid #eee", padding: 7, boxSizing: "border-box" }}
          >
            <div style={{ fontWeight: 700, color: "#4c9aff", display: "flex", alignItems: "center", gap: 4 }}>
              {vm.key}
              {vm.browseUrl && (
                <a
                  href={vm.browseUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  aria-label={`Open ${vm.key} in Jira`}
                  title={`Open ${vm.key} in Jira`}
                  style={{ fontSize: 11, textDecoration: "none" }}
                >
                  ↗
                </a>
              )}
            </div>
            <div style={{ color: "#42526e", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{vm.summary || (vm.error ? "—" : "")}</div>
            {vm.error ? (
              <div style={{ color: "#de350b", fontSize: 11 }}>{vm.error}</div>
            ) : (
              <div style={{ color: "#6b778c", fontSize: 11 }}>
                {vm.statusAtStart ?? "?"} → {vm.finalStatus ?? "?"} · {vm.currentAssignee ?? "Unassigned"}
              </div>
            )}
          </div>
          <div style={{ position: "relative", flex: 1, minHeight: 52 }}>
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
                    style={{
                      position: "absolute", left: `${left}%`, width: `${width}%`, top: 4, height: 44,
                      background: statusColor(b.status), color: "#fff",
                      borderRadius: 4, overflow: "hidden", padding: "4px 6px", boxSizing: "border-box",
                      display: "flex", flexDirection: "column", justifyContent: "center",
                    }}
                  >
                    <span style={{ fontSize: 11, fontWeight: 700, whiteSpace: "nowrap", textOverflow: "ellipsis", overflow: "hidden" }}>
                      {b.status}
                    </span>
                    <span style={{ fontSize: 9, opacity: 0.92, whiteSpace: "nowrap", textOverflow: "ellipsis", overflow: "hidden" }}>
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
