import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { TicketDetail } from "./TicketDetail";
import type { TicketViewModel, DateRange } from "@/lib/types";

const range: DateRange = { start: "2026-06-05T00:00:00.000Z", end: "2026-06-10T00:00:00.000Z" };

const vm: TicketViewModel = {
  key: "PROJ-1", summary: "First", created: "2026-06-01T00:00:00.000Z", currentAssignee: "Alice",
  statusAtStart: "In Progress",
  statusChanges: [{ at: "2026-06-07T00:00:00.000Z", by: "Bob", from: "In Progress", to: "QA" }],
  finalStatus: "QA",
  assigneeTimeline: [{ assignee: "Alice", start: range.start, end: range.end }],
  commentSummary: "QA found a bug.",
  comments: [{ author: "Bob", created: "2026-06-07T00:00:00.000Z", body: "found a bug" }],
};

describe("TicketDetail", () => {
  it("renders each status change with author", () => {
    render(<TicketDetail vm={vm} range={range} />);
    expect(screen.getByText(/In Progress → QA/)).toBeInTheDocument();
    expect(screen.getAllByText(/Bob/).length).toBeGreaterThan(0);
  });

  it("renders the comment summary when present", () => {
    render(<TicketDetail vm={vm} range={range} />);
    expect(screen.getByText("QA found a bug.")).toBeInTheDocument();
  });
});
