import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ResultsToolbar } from "./ResultsToolbar";
import { EMPTY_FILTERS } from "@/lib/ticket-filter-sort";
import type { TicketViewModel } from "@/lib/types";

function ticket(key: string, over: Partial<TicketViewModel> = {}): TicketViewModel {
  return {
    key, summary: key, created: "", currentAssignee: null, issueType: null, priority: null,
    statusAtStart: null, statusChanges: [], finalStatus: null, assigneeTimeline: [],
    commentSummary: null, comments: [], ...over,
  };
}

const tickets = [
  ticket("PROJ-1", { currentAssignee: "Alice", issueType: "Bug", priority: "High" }),
  ticket("PROJ-2", { currentAssignee: "Bob", issueType: "Story", priority: "Low" }),
];

const sort = { field: "key" as const, dir: "asc" as const };

const baseProps = {
  tickets,
  filters: EMPTY_FILTERS,
  onToggleFilter: () => {},
  onClearFilters: () => {},
  sort,
  onSortChange: () => {},
  shown: 2,
  total: 2,
};

describe("ResultsToolbar", () => {
  it("renders facet checkboxes from the result set", () => {
    render(<ResultsToolbar {...baseProps} />);
    expect(screen.getByLabelText("Alice")).toBeInTheDocument();
    expect(screen.getByLabelText("Bob")).toBeInTheDocument();
    expect(screen.getByLabelText("Bug")).toBeInTheDocument();
  });

  it("checking an assignee calls onToggleFilter", () => {
    const onToggleFilter = vi.fn();
    render(<ResultsToolbar {...baseProps} onToggleFilter={onToggleFilter} />);
    fireEvent.click(screen.getByLabelText("Alice"));
    expect(onToggleFilter).toHaveBeenCalledWith("assignees", "Alice");
  });

  it("changing the sort field calls onSortChange", () => {
    const onSortChange = vi.fn();
    render(<ResultsToolbar {...baseProps} onSortChange={onSortChange} />);
    fireEvent.change(screen.getByDisplayValue("Ticket ID"), { target: { value: "priority" } });
    expect(onSortChange).toHaveBeenCalledWith({ field: "priority", dir: "asc" });
  });

  it("toggling direction flips asc/desc", () => {
    const onSortChange = vi.fn();
    render(<ResultsToolbar {...baseProps} onSortChange={onSortChange} />);
    fireEvent.click(screen.getByLabelText("Toggle sort direction"));
    expect(onSortChange).toHaveBeenCalledWith({ field: "key", dir: "desc" });
  });

  it("shows the shown/total count", () => {
    render(<ResultsToolbar {...baseProps} shown={1} total={2} />);
    expect(screen.getByText("Showing 1 of 2")).toBeInTheDocument();
  });

  it("Clear filters appears only when a filter is active", () => {
    const { rerender } = render(<ResultsToolbar {...baseProps} />);
    expect(screen.queryByText("Clear filters")).not.toBeInTheDocument();
    rerender(<ResultsToolbar {...baseProps} filters={{ ...EMPTY_FILTERS, assignees: ["Alice"] }} />);
    expect(screen.getByText("Clear filters")).toBeInTheDocument();
  });
});
