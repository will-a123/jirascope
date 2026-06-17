"use client";

import type { TicketViewModel } from "@/lib/types";
import {
  uniqueValues,
  type Facet,
  type Filters,
  type Sort,
  type SortField,
} from "@/lib/ticket-filter-sort";
import { Button } from "@/components/ui/button";
import { controlCls } from "@/lib/ui";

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
    <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
      {FACETS.map(({ facet, label }) => {
        const selected = filters[facet];
        const options = uniqueValues(tickets, facet);
        return (
          <details key={facet} className="relative">
            <summary
              className={
                selected.length > 0
                  ? "flex h-8 cursor-pointer list-none items-center rounded-md border border-primary bg-primary px-3 text-primary-foreground shadow-xs"
                  : "flex h-8 cursor-pointer list-none items-center rounded-md border bg-background px-3 shadow-xs hover:bg-accent"
              }
            >
              {label}{selected.length > 0 ? ` (${selected.length})` : ""}
            </summary>
            <div className="absolute z-50 mt-1 max-h-60 min-w-44 overflow-y-auto rounded-md border bg-popover p-2 text-popover-foreground shadow-md">
              {options.map((v) => (
                <label key={v} className="flex cursor-pointer items-center gap-2 whitespace-nowrap rounded px-1 py-1 hover:bg-accent">
                  <input
                    type="checkbox"
                    checked={selected.includes(v)}
                    onChange={() => onToggleFilter(facet, v)}
                    className="size-4 accent-primary"
                  />
                  {v}
                </label>
              ))}
            </div>
          </details>
        );
      })}

      <label className="flex items-center gap-1">
        Sort:
        <select
          value={sort.field}
          onChange={(e) => onSortChange({ ...sort, field: e.target.value as SortField })}
          className={controlCls}
        >
          {SORT_FIELDS.map((s) => (
            <option key={s.field} value={s.field}>{s.label}</option>
          ))}
        </select>
      </label>
      <Button
        variant="outline"
        type="button"
        className="h-8"
        aria-label="Toggle sort direction"
        onClick={() => onSortChange({ ...sort, dir: sort.dir === "asc" ? "desc" : "asc" })}
      >
        {sort.dir === "asc" ? "▲ Asc" : "▼ Desc"}
      </Button>

      {anyFilter && (
        <button type="button" onClick={onClearFilters} className="text-muted-foreground hover:underline">
          Clear filters
        </button>
      )}

      <span className="ml-auto text-muted-foreground">
        Showing {shown} of {total}
      </span>
    </div>
  );
}
