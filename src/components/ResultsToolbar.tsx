"use client";

import type { TicketViewModel } from "@/lib/types";
import {
  uniqueValues,
  type Facet,
  type Filters,
  type Sort,
  type SortField,
} from "@/lib/ticket-filter-sort";

interface Props {
  tickets: TicketViewModel[];
  filters: Filters;
  onToggleFilter: (facet: Facet, value: string) => void;
  onClearFilters: () => void;
  sort: Sort;
  onSortChange: (sort: Sort) => void;
  shown: number;
  total: number;
}

const FACETS: { facet: Facet; label: string }[] = [
  { facet: "assignees", label: "Assignee" },
  { facet: "issueTypes", label: "Work type" },
  { facet: "priorities", label: "Priority" },
];

const SORT_FIELDS: { field: SortField; label: string }[] = [
  { field: "key", label: "Ticket ID" },
  { field: "assignee", label: "Assignee" },
  { field: "issueType", label: "Work type" },
  { field: "priority", label: "Priority" },
];

export function ResultsToolbar({
  tickets,
  filters,
  onToggleFilter,
  onClearFilters,
  sort,
  onSortChange,
  shown,
  total,
}: Props) {
  const anyFilter = filters.assignees.length + filters.issueTypes.length + filters.priorities.length > 0;

  return (
    <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap", margin: "0 0 10px", fontSize: 13 }}>
      {FACETS.map(({ facet, label }) => {
        const selected = filters[facet];
        const options = uniqueValues(tickets, facet);
        return (
          <details key={facet} style={{ position: "relative" }}>
            <summary style={{ cursor: "pointer", listStyle: "none", border: "1px solid #ccc", borderRadius: 4, padding: "3px 8px" }}>
              {label}{selected.length > 0 ? ` (${selected.length})` : ""}
            </summary>
            <div style={{ position: "absolute", zIndex: 5, background: "#fff", border: "1px solid #ccc", borderRadius: 4, padding: 8, minWidth: 160, maxHeight: 240, overflowY: "auto", boxShadow: "0 2px 8px rgba(0,0,0,.12)" }}>
              {options.map((v) => (
                <label key={v} style={{ display: "block", whiteSpace: "nowrap", padding: "2px 0" }}>
                  <input
                    type="checkbox"
                    checked={selected.includes(v)}
                    onChange={() => onToggleFilter(facet, v)}
                  />{" "}
                  {v}
                </label>
              ))}
            </div>
          </details>
        );
      })}

      <label>
        Sort:&nbsp;
        <select
          value={sort.field}
          onChange={(e) => onSortChange({ ...sort, field: e.target.value as SortField })}
        >
          {SORT_FIELDS.map((s) => (
            <option key={s.field} value={s.field}>{s.label}</option>
          ))}
        </select>
      </label>
      <button
        type="button"
        aria-label="Toggle sort direction"
        onClick={() => onSortChange({ ...sort, dir: sort.dir === "asc" ? "desc" : "asc" })}
        style={{ cursor: "pointer" }}
      >
        {sort.dir === "asc" ? "▲ Asc" : "▼ Desc"}
      </button>

      {anyFilter && (
        <button type="button" onClick={onClearFilters} style={{ cursor: "pointer" }}>
          Clear filters
        </button>
      )}

      <span style={{ color: "#6b778c", marginLeft: "auto" }}>
        Showing {shown} of {total}
      </span>
    </div>
  );
}
