import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { SwimlaneGrid } from "./SwimlaneGrid";
import type { TicketViewModel, DateRange } from "@/lib/types";

const range: DateRange = { start: "2026-06-05T00:00:00.000Z", end: "2026-06-10T00:00:00.000Z" };

const tickets: TicketViewModel[] = [
  {
    key: "PROJ-1", summary: "First", created: "2026-06-01T00:00:00.000Z", currentAssignee: "Alice",
    statusAtStart: "In Progress",
    statusChanges: [{ at: "2026-06-07T00:00:00.000Z", by: "Bob", from: "In Progress", to: "QA" }],
    finalStatus: "QA", assigneeTimeline: [], commentSummary: null, comments: [],
  },
  {
    key: "PROJ-2", summary: "Second", created: "2026-06-02T00:00:00.000Z", currentAssignee: null,
    statusAtStart: null, statusChanges: [], finalStatus: null, assigneeTimeline: [],
    commentSummary: null, comments: [], error: "404 not found",
  },
];

describe("SwimlaneGrid", () => {
  it("renders a row per ticket with id and summary", () => {
    render(<SwimlaneGrid tickets={tickets} range={range} selectedKey={null} onSelect={() => {}} />);
    expect(screen.getByText("PROJ-1")).toBeInTheDocument();
    expect(screen.getByText("First")).toBeInTheDocument();
    expect(screen.getByText("PROJ-2")).toBeInTheDocument();
  });

  it("shows the error on an error row", () => {
    render(<SwimlaneGrid tickets={tickets} range={range} selectedKey={null} onSelect={() => {}} />);
    expect(screen.getByText(/404 not found/)).toBeInTheDocument();
  });

  it("marks the date header and gutter as sticky", () => {
    const { container } = render(<SwimlaneGrid tickets={tickets} range={range} selectedKey={null} onSelect={() => {}} />);
    expect(container.querySelector('[data-testid="date-header"]')).toHaveStyle({ position: "sticky" });
    expect(container.querySelector('[data-testid="gutter-PROJ-1"]')).toHaveStyle({ position: "sticky" });
  });

  it("calls onSelect with the ticket key when an unselected row is clicked", () => {
    const onSelect = vi.fn();
    render(<SwimlaneGrid tickets={tickets} range={range} selectedKey={null} onSelect={onSelect} />);
    fireEvent.click(screen.getByText("First"));
    expect(onSelect).toHaveBeenCalledWith("PROJ-1");
  });

  it("clicking the already-selected row toggles it closed (onSelect null)", () => {
    const onSelect = vi.fn();
    render(<SwimlaneGrid tickets={tickets} range={range} selectedKey="PROJ-1" onSelect={onSelect} />);
    fireEvent.click(screen.getByText("First"));
    expect(onSelect).toHaveBeenCalledWith(null);
  });
});
