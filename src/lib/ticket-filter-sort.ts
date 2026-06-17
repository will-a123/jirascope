import type { TicketViewModel } from "./types";

export type Facet = "assignees" | "issueTypes" | "priorities";

export interface Filters {
  assignees: string[];
  issueTypes: string[];
  priorities: string[];
}

export type SortField = "key" | "assignee" | "issueType" | "priority";

export interface Sort {
  field: SortField;
  dir: "asc" | "desc";
}

export const EMPTY_FILTERS: Filters = { assignees: [], issueTypes: [], priorities: [] };

// Label used for a missing facet value (unassigned, no type, no priority).
export const UNSET = "—";

export function facetValue(t: TicketViewModel, facet: Facet): string {
  switch (facet) {
    case "assignees":
      return t.currentAssignee ?? UNSET;
    case "issueTypes":
      return t.issueType ?? UNSET;
    case "priorities":
      return t.priority ?? UNSET;
  }
}

// Distinct values present in the result set for a facet, for building filter UI.
export function uniqueValues(tickets: TicketViewModel[], facet: Facet): string[] {
  const set = new Set<string>();
  for (const t of tickets) set.add(facetValue(t, facet));
  const hasUnset = set.delete(UNSET);
  const out = [...set].sort((a, b) => a.localeCompare(b));
  if (hasUnset) out.push(UNSET); // keep the "missing" bucket last
  return out;
}

const PRIORITY_RANK: Record<string, number> = {
  highest: 0,
  high: 1,
  medium: 2,
  low: 3,
  lowest: 4,
};

function priorityRank(p?: string | null): number {
  if (!p) return 99;
  return PRIORITY_RANK[p.toLowerCase()] ?? 50;
}

function parseKey(key: string): { proj: string; num: number } {
  const m = key.match(/^(.*?)-(\d+)$/);
  return m ? { proj: m[1], num: Number(m[2]) } : { proj: key, num: 0 };
}

// Natural ticket-key order: PROJ-2 before PROJ-10, grouped by project.
function keyCompare(a: string, b: string): number {
  const A = parseKey(a);
  const B = parseKey(b);
  return A.proj === B.proj ? A.num - B.num : A.proj.localeCompare(B.proj);
}

function baseCompare(a: TicketViewModel, b: TicketViewModel, field: SortField): number {
  switch (field) {
    case "key":
      return keyCompare(a.key, b.key);
    case "assignee":
      return (a.currentAssignee ?? "").localeCompare(b.currentAssignee ?? "");
    case "issueType":
      return (a.issueType ?? "").localeCompare(b.issueType ?? "");
    case "priority":
      return priorityRank(a.priority) - priorityRank(b.priority);
  }
}

export function applyFilterSort(
  tickets: TicketViewModel[],
  filters: Filters,
  sort: Sort,
): TicketViewModel[] {
  const matches = (t: TicketViewModel) =>
    (filters.assignees.length === 0 || filters.assignees.includes(facetValue(t, "assignees"))) &&
    (filters.issueTypes.length === 0 || filters.issueTypes.includes(facetValue(t, "issueTypes"))) &&
    (filters.priorities.length === 0 || filters.priorities.includes(facetValue(t, "priorities")));

  const mult = sort.dir === "asc" ? 1 : -1;
  return tickets
    .filter(matches)
    .sort((a, b) => mult * baseCompare(a, b, sort.field) || keyCompare(a.key, b.key));
}

// Toggle a value in a facet's selected list (immutably).
export function toggleFilter(filters: Filters, facet: Facet, value: string): Filters {
  const current = filters[facet];
  const next = current.includes(value) ? current.filter((v) => v !== value) : [...current, value];
  return { ...filters, [facet]: next };
}
