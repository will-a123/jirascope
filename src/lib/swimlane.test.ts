import { describe, it, expect } from "vitest";
import { statusBlocks, positionPct, statusColor } from "./swimlane";
import type { TicketViewModel, DateRange } from "./types";

const range: DateRange = { start: "2026-06-05T00:00:00.000Z", end: "2026-06-10T00:00:00.000Z" };

const vm = (overrides: Partial<TicketViewModel> = {}): TicketViewModel => ({
  key: "PROJ-1",
  summary: "s",
  created: "2026-06-01T00:00:00.000Z",
  currentAssignee: "Alice",
  statusAtStart: "In Progress",
  statusChanges: [
    { at: "2026-06-07T00:00:00.000Z", by: "Bob", from: "In Progress", to: "QA" },
  ],
  finalStatus: "QA",
  assigneeTimeline: [],
  commentSummary: null,
  comments: [],
  ...overrides,
});

describe("statusBlocks", () => {
  it("builds contiguous blocks from start status + changes, clipped to range end", () => {
    const blocks = statusBlocks(vm(), range);
    expect(blocks).toEqual([
      { status: "In Progress", start: "2026-06-05T00:00:00.000Z", end: "2026-06-07T00:00:00.000Z" },
      { status: "QA", start: "2026-06-07T00:00:00.000Z", end: "2026-06-10T00:00:00.000Z" },
    ]);
  });

  it("starts the first block at the create date when the ticket opened inside the range", () => {
    const blocks = statusBlocks(
      vm({ created: "2026-06-07T00:00:00.000Z", statusChanges: [], finalStatus: "In Progress" }),
      range,
    );
    expect(blocks).toEqual([
      { status: "In Progress", start: "2026-06-07T00:00:00.000Z", end: "2026-06-10T00:00:00.000Z" },
    ]);
  });

  it("single block when there are no in-range changes", () => {
    const blocks = statusBlocks(vm({ statusChanges: [], finalStatus: "In Progress" }), range);
    expect(blocks).toEqual([
      { status: "In Progress", start: "2026-06-05T00:00:00.000Z", end: "2026-06-10T00:00:00.000Z" },
    ]);
  });
});

describe("positionPct", () => {
  it("maps a timestamp to a percentage across the range", () => {
    expect(positionPct("2026-06-05T00:00:00.000Z", range)).toBe(0);
    expect(positionPct("2026-06-10T00:00:00.000Z", range)).toBe(100);
    expect(positionPct("2026-06-07T12:00:00.000Z", range)).toBeCloseTo(50, 1);
  });
});

describe("statusColor", () => {
  it("maps known status families to stable colors", () => {
    expect(statusColor("QA")).toBe(statusColor("QA"));
    expect(statusColor("Reopened")).not.toBe(statusColor("Done"));
  });

  it("prefers a user override (case-insensitive) over the palette", () => {
    expect(statusColor("QA", { qa: "#abcdef" })).toBe("#abcdef");
    expect(statusColor("Custom", { custom: "#123456" })).toBe("#123456");
  });
});
