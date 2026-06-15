import { describe, it, expect } from "vitest";
import { buildTicketModel } from "./changelog-model";
import type { RawIssue, RawHistory, DateRange } from "./types";

const range: DateRange = { start: "2026-06-05T00:00:00.000Z", end: "2026-06-10T00:00:00.000Z" };

function issue(currentStatus: string, currentAssignee: string | null = null): RawIssue {
  return {
    key: "PROJ-1",
    fields: {
      summary: "Test ticket",
      created: "2026-06-01T00:00:00.000Z",
      status: { name: currentStatus },
      assignee: currentAssignee ? { displayName: currentAssignee } : null,
    },
  };
}

function statusHistory(created: string, from: string, to: string, by = "Alice"): RawHistory {
  return {
    created,
    author: { displayName: by },
    items: [{ field: "status", from: null, to: null, fromString: from, toString: to }],
  };
}

describe("buildTicketModel status reconstruction", () => {
  it("no transitions: start and final are current status", () => {
    const vm = buildTicketModel(issue("In Progress"), [], range);
    expect(vm.statusAtStart).toBe("In Progress");
    expect(vm.statusChanges).toEqual([]);
    expect(vm.finalStatus).toBe("In Progress");
  });

  it("all transitions before range: start = last pre-range 'to', no in-range changes", () => {
    const h = [
      statusHistory("2026-06-02T00:00:00.000Z", "To Do", "In Progress"),
      statusHistory("2026-06-03T00:00:00.000Z", "In Progress", "In Review"),
    ];
    const vm = buildTicketModel(issue("In Review"), h, range);
    expect(vm.statusAtStart).toBe("In Review");
    expect(vm.statusChanges).toEqual([]);
    expect(vm.finalStatus).toBe("In Review");
  });

  it("all transitions after range: start = earliest 'from', no in-range changes", () => {
    const h = [statusHistory("2026-06-20T00:00:00.000Z", "To Do", "In Progress")];
    const vm = buildTicketModel(issue("In Progress"), h, range);
    expect(vm.statusAtStart).toBe("To Do");
    expect(vm.statusChanges).toEqual([]);
    expect(vm.finalStatus).toBe("To Do");
  });

  it("straddling: captures in-range changes and final", () => {
    const h = [
      statusHistory("2026-06-02T00:00:00.000Z", "To Do", "In Progress"),
      statusHistory("2026-06-06T00:00:00.000Z", "In Progress", "QA", "Bob"),
      statusHistory("2026-06-08T00:00:00.000Z", "QA", "Reopened", "Carol"),
      statusHistory("2026-06-20T00:00:00.000Z", "Reopened", "Done"),
    ];
    const vm = buildTicketModel(issue("Done"), h, range);
    expect(vm.statusAtStart).toBe("In Progress");
    expect(vm.statusChanges).toEqual([
      { at: "2026-06-06T00:00:00.000Z", by: "Bob", from: "In Progress", to: "QA" },
      { at: "2026-06-08T00:00:00.000Z", by: "Carol", from: "QA", to: "Reopened" },
    ]);
    expect(vm.finalStatus).toBe("Reopened");
  });

  it("transition exactly at start counts toward starting state, not in-range", () => {
    const h = [statusHistory("2026-06-05T00:00:00.000Z", "To Do", "In Progress")];
    const vm = buildTicketModel(issue("In Progress"), h, range);
    expect(vm.statusAtStart).toBe("In Progress");
    expect(vm.statusChanges).toEqual([]);
  });

  it("transition exactly at end counts as in-range", () => {
    const h = [statusHistory("2026-06-10T00:00:00.000Z", "In Progress", "Done")];
    const vm = buildTicketModel(issue("Done"), h, range);
    expect(vm.statusChanges).toHaveLength(1);
    expect(vm.finalStatus).toBe("Done");
  });

  it("uses author 'Unknown' when displayName missing", () => {
    const h: RawHistory[] = [
      { created: "2026-06-06T00:00:00.000Z", items: [{ field: "status", from: null, to: null, fromString: "A", toString: "B" }] },
    ];
    const vm = buildTicketModel(issue("B"), h, range);
    expect(vm.statusChanges[0].by).toBe("Unknown");
  });

  it("ignores non-status items when building status transitions", () => {
    const h: RawHistory[] = [
      { created: "2026-06-06T00:00:00.000Z", author: { displayName: "Alice" }, items: [{ field: "priority", from: null, to: null, fromString: "Low", toString: "High" }] },
    ];
    const vm = buildTicketModel(issue("In Progress"), h, range);
    expect(vm.statusChanges).toEqual([]);
  });
});
