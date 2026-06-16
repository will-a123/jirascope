import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("./jira-client", () => ({
  resolveKeys: vi.fn(),
  fetchIssueWithChangelog: vi.fn(),
  fetchComments: vi.fn(),
}));
vi.mock("./comment-summary", () => ({ summarizeComments: vi.fn() }));

import { buildReport } from "./report";
import * as jira from "./jira-client";
import { summarizeComments } from "./comment-summary";
import type { RawIssue } from "./types";

const range = { start: "2026-06-05T00:00:00.000Z", end: "2026-06-10T00:00:00.000Z" };

function rawIssue(key: string): RawIssue {
  return {
    key,
    fields: { summary: `sum ${key}`, created: "2026-06-01T00:00:00.000Z", status: { name: "Done" }, assignee: { displayName: "Alice" } },
  };
}

beforeEach(() => vi.clearAllMocks());

describe("buildReport", () => {
  it("builds a view model per resolved key", async () => {
    (jira.resolveKeys as any).mockResolvedValue({ keys: ["PROJ-1", "PROJ-2"], total: 2, truncated: false });
    (jira.fetchIssueWithChangelog as any).mockImplementation(async (k: string) => ({ issue: rawIssue(k), histories: [] }));
    (jira.fetchComments as any).mockResolvedValue([]);
    (summarizeComments as any).mockResolvedValue(null);

    const out = await buildReport({ mode: "list", value: "PROJ-1,PROJ-2" }, range, false);
    expect(out.truncated).toBe(false);
    expect(out.tickets.map((t) => t.key)).toEqual(["PROJ-1", "PROJ-2"]);
    expect(summarizeComments).not.toHaveBeenCalled();
  });

  it("builds a Jira browse URL from JIRA_BASE_URL", async () => {
    process.env.JIRA_BASE_URL = "https://x.atlassian.net";
    (jira.resolveKeys as any).mockResolvedValue({ keys: ["PROJ-1"], total: 1, truncated: false });
    (jira.fetchIssueWithChangelog as any).mockResolvedValue({ issue: rawIssue("PROJ-1"), histories: [] });
    (jira.fetchComments as any).mockResolvedValue([]);

    const out = await buildReport({ mode: "single", value: "PROJ-1" }, range, false);
    expect(out.tickets[0].browseUrl).toBe("https://x.atlassian.net/browse/PROJ-1");
    delete process.env.JIRA_BASE_URL;
  });

  it("isolates a failing ticket as an error row", async () => {
    (jira.resolveKeys as any).mockResolvedValue({ keys: ["OK-1", "BAD-1"], total: 2, truncated: false });
    (jira.fetchIssueWithChangelog as any).mockImplementation(async (k: string) => {
      if (k === "BAD-1") throw new Error("404 not found");
      return { issue: rawIssue(k), histories: [] };
    });
    (jira.fetchComments as any).mockResolvedValue([]);

    const out = await buildReport({ mode: "list", value: "OK-1,BAD-1" }, range, false);
    const bad = out.tickets.find((t) => t.key === "BAD-1");
    expect(bad?.error).toMatch(/404/);
    const ok = out.tickets.find((t) => t.key === "OK-1");
    expect(ok?.error).toBeUndefined();
  });

  it("attaches summary when summarize=true", async () => {
    (jira.resolveKeys as any).mockResolvedValue({ keys: ["PROJ-1"], total: 1, truncated: false });
    (jira.fetchIssueWithChangelog as any).mockResolvedValue({ issue: rawIssue("PROJ-1"), histories: [] });
    (jira.fetchComments as any).mockResolvedValue([{ author: "Alice", created: "2026-06-06T00:00:00.000Z", body: "hi" }]);
    (summarizeComments as any).mockResolvedValue("a summary");

    const out = await buildReport({ mode: "single", value: "PROJ-1" }, range, true);
    expect(out.tickets[0].commentSummary).toBe("a summary");
    expect(out.tickets[0].comments).toHaveLength(1);
  });
});
