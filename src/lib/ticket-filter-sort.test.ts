import { describe, it, expect } from "vitest";
import {
  uniqueValues,
  applyFilterSort,
  toggleFilter,
  EMPTY_FILTERS,
  UNSET,
  type Filters,
} from "./ticket-filter-sort";
import type { TicketViewModel } from "./types";

function ticket(key: string, over: Partial<TicketViewModel> = {}): TicketViewModel {
  return {
    key,
    summary: key,
    created: "2026-06-01T00:00:00.000Z",
    currentAssignee: null,
    issueType: null,
    priority: null,
    statusAtStart: null,
    statusChanges: [],
    finalStatus: null,
    assigneeTimeline: [],
    commentSummary: null,
    comments: [],
    ...over,
  };
}

const tickets: TicketViewModel[] = [
  ticket("PROJ-10", { currentAssignee: "Bob", issueType: "Bug", priority: "Low" }),
  ticket("PROJ-2", { currentAssignee: "Alice", issueType: "Story", priority: "Highest" }),
  ticket("PROJ-3", { currentAssignee: "Bob", issueType: "Bug", priority: "Medium" }),
  ticket("PROJ-1", { currentAssignee: null, issueType: "Task", priority: null }),
];

const sortKeyAsc = { field: "key" as const, dir: "asc" as const };

describe("uniqueValues", () => {
  it("lists distinct assignees with UNSET for missing", () => {
    expect(uniqueValues(tickets, "assignees")).toEqual(["Alice", "Bob", UNSET]);
  });
  it("lists distinct issue types", () => {
    expect(uniqueValues(tickets, "issueTypes")).toEqual(["Bug", "Story", "Task"]);
  });
});

describe("applyFilterSort — sorting", () => {
  it("sorts by ticket key naturally (PROJ-2 before PROJ-10)", () => {
    const out = applyFilterSort(tickets, EMPTY_FILTERS, sortKeyAsc);
    expect(out.map((t) => t.key)).toEqual(["PROJ-1", "PROJ-2", "PROJ-3", "PROJ-10"]);
  });

  it("descending reverses key order", () => {
    const out = applyFilterSort(tickets, EMPTY_FILTERS, { field: "key", dir: "desc" });
    expect(out.map((t) => t.key)).toEqual(["PROJ-10", "PROJ-3", "PROJ-2", "PROJ-1"]);
  });

  it("sorts by priority severity (Highest first), not alphabetically", () => {
    const out = applyFilterSort(tickets, EMPTY_FILTERS, { field: "priority", dir: "asc" });
    // Highest, Low, Medium, then null(99). Highest=0, Medium=2, Low=3, null=99
    expect(out.map((t) => t.priority)).toEqual(["Highest", "Medium", "Low", null]);
  });

  it("sorts by assignee with key tiebreak", () => {
    const out = applyFilterSort(tickets, EMPTY_FILTERS, { field: "assignee", dir: "asc" });
    // "" (null) first, then Alice, then Bob (PROJ-3 before PROJ-10 by key tiebreak)
    expect(out.map((t) => t.key)).toEqual(["PROJ-1", "PROJ-2", "PROJ-3", "PROJ-10"]);
  });
});

describe("applyFilterSort — filtering (multi-select)", () => {
  it("no filters returns all", () => {
    expect(applyFilterSort(tickets, EMPTY_FILTERS, sortKeyAsc)).toHaveLength(4);
  });

  it("filters by a single assignee", () => {
    const f: Filters = { ...EMPTY_FILTERS, assignees: ["Bob"] };
    expect(applyFilterSort(tickets, f, sortKeyAsc).map((t) => t.key)).toEqual(["PROJ-3", "PROJ-10"]);
  });

  it("filters by multiple assignees (OR within facet)", () => {
    const f: Filters = { ...EMPTY_FILTERS, assignees: ["Alice", "Bob"] };
    expect(applyFilterSort(tickets, f, sortKeyAsc)).toHaveLength(3);
  });

  it("combines facets (AND across facets)", () => {
    const f: Filters = { assignees: ["Bob"], issueTypes: ["Bug"], priorities: ["Low"] };
    expect(applyFilterSort(tickets, f, sortKeyAsc).map((t) => t.key)).toEqual(["PROJ-10"]);
  });

  it("matches the UNSET sentinel for missing values", () => {
    const f: Filters = { ...EMPTY_FILTERS, assignees: [UNSET] };
    expect(applyFilterSort(tickets, f, sortKeyAsc).map((t) => t.key)).toEqual(["PROJ-1"]);
  });
});

describe("toggleFilter", () => {
  it("adds then removes a value", () => {
    const a = toggleFilter(EMPTY_FILTERS, "priorities", "High");
    expect(a.priorities).toEqual(["High"]);
    const b = toggleFilter(a, "priorities", "High");
    expect(b.priorities).toEqual([]);
  });
});
