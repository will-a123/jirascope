"use client";

import type { TicketViewModel, DateRange } from "@/lib/types";
import { statusBlocks, positionPct, statusColor } from "@/lib/swimlane";
import { ticketUrl } from "@/lib/jira-links";

interface Props {
  tickets: TicketViewModel[];
  range: DateRange;
  onSelect: (key: string) => void;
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

export function SwimlaneGrid({ tickets, range, onSelect, maxHeight = "70vh" }: Props) {
  const ticks = dayTicks(range);
  return (
    <div style={{ overflow: "auto", maxHeight, border: "1px solid #ddd", fontSize: 13 }}>
      <div style={{ display: "flex", position: "sticky", top: 0, zIndex: 3, background: "#fff" }} data-testid="date-header">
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
        <div key={vm.key} style={{ display: "flex", borderBottom: "1px solid #eee", cursor: "pointer" }} onClick={() => onSelect(vm.key)}>
          <div
            data-testid={`gutter-${vm.key}`}
            style={{ flex: `0 0 ${GUTTER}px`, position: "sticky", left: 0, zIndex: 2, background: "#fff", borderRight: "1px solid #eee", padding: 7, boxSizing: "border-box" }}
          >
            <div style={{ fontWeight: 700, color: "#4c9aff", display: "flex", alignItems: "center", gap: 4 }}>
              {vm.key}
              {ticketUrl(vm.key) && (
                <a
                  href={ticketUrl(vm.key)!}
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
          <div style={{ position: "relative", flex: 1, minHeight: 34 }}>
            {!vm.error &&
              statusBlocks(vm, range).map((b, i) => {
                const left = positionPct(b.start, range);
                const width = positionPct(b.end, range) - left;
                return (
                  <div
                    key={i}
                    title={`${b.status ?? "?"} (${b.start} → ${b.end})`}
                    style={{
                      position: "absolute", left: `${left}%`, width: `${width}%`, top: 5, height: 24,
                      background: statusColor(b.status), color: "#fff", fontSize: 10, fontWeight: 600,
                      borderRadius: 3, overflow: "hidden", whiteSpace: "nowrap", padding: "4px 5px", boxSizing: "border-box",
                    }}
                  >
                    {b.status}
                  </div>
                );
              })}
          </div>
        </div>
      ))}
    </div>
  );
}
