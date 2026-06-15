import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { resolveKeys, fetchIssueWithChangelog, fetchComments } from "./jira-client";

const ENV = {
  JIRA_BASE_URL: "https://x.atlassian.net",
  JIRA_EMAIL: "me@x.com",
  JIRA_TOKEN: "tok",
  MAX_TICKETS: "100",
};

beforeEach(() => {
  Object.assign(process.env, ENV);
  vi.restoreAllMocks();
});
afterEach(() => vi.restoreAllMocks());

function mockFetchOnce(body: unknown, ok = true, status = 200) {
  return { ok, status, json: async () => body, text: async () => JSON.stringify(body), headers: new Headers() } as Response;
}

describe("resolveKeys", () => {
  it("single mode returns the trimmed key", async () => {
    const keys = await resolveKeys({ mode: "single", value: "  PROJ-1 " });
    expect(keys).toEqual({ keys: ["PROJ-1"], total: 1, truncated: false });
  });

  it("list mode splits on commas/whitespace", async () => {
    const keys = await resolveKeys({ mode: "list", value: "PROJ-1, PROJ-2\nPROJ-3" });
    expect(keys.keys).toEqual(["PROJ-1", "PROJ-2", "PROJ-3"]);
  });

  it("jql mode pages through search/jql until isLast", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch");
    fetchMock.mockResolvedValueOnce(
      mockFetchOnce({ issues: [{ key: "PROJ-1" }], nextPageToken: "t2", isLast: false }),
    );
    fetchMock.mockResolvedValueOnce(
      mockFetchOnce({ issues: [{ key: "PROJ-2" }], isLast: true }),
    );
    const res = await resolveKeys({ mode: "jql", value: "project = PROJ" });
    expect(res.keys).toEqual(["PROJ-1", "PROJ-2"]);
    expect(res.truncated).toBe(false);
  });

  it("jql truncates at MAX_TICKETS and flags it", async () => {
    process.env.MAX_TICKETS = "1";
    const fetchMock = vi.spyOn(globalThis, "fetch");
    fetchMock.mockResolvedValueOnce(
      mockFetchOnce({ issues: [{ key: "PROJ-1" }, { key: "PROJ-2" }], isLast: true }),
    );
    const res = await resolveKeys({ mode: "jql", value: "project = PROJ" });
    expect(res.keys).toEqual(["PROJ-1"]);
    expect(res.truncated).toBe(true);
  });
});

describe("fetchIssueWithChangelog", () => {
  it("returns histories inline when not paginated", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      mockFetchOnce({
        key: "PROJ-1",
        fields: { summary: "s", created: "2026-06-01T00:00:00.000Z", status: { name: "Done" }, assignee: null },
        changelog: { histories: [{ created: "2026-06-02T00:00:00.000Z", items: [] }], total: 1, maxResults: 100 },
      }),
    );
    const { issue, histories } = await fetchIssueWithChangelog("PROJ-1");
    expect(issue.key).toBe("PROJ-1");
    expect(histories).toHaveLength(1);
  });

  it("paginates changelog when total exceeds maxResults", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch");
    fetchMock.mockResolvedValueOnce(
      mockFetchOnce({
        key: "PROJ-1",
        fields: { summary: "s", created: "2026-06-01T00:00:00.000Z", status: { name: "Done" }, assignee: null },
        changelog: { histories: [{ created: "a", items: [] }], total: 2, maxResults: 1 },
      }),
    );
    fetchMock.mockResolvedValueOnce(
      mockFetchOnce({ values: [{ created: "a", items: [] }, { created: "b", items: [] }], total: 2, startAt: 0, maxResults: 100, isLast: true }),
    );
    const { histories } = await fetchIssueWithChangelog("PROJ-1");
    expect(histories).toHaveLength(2);
  });

  it("throws a descriptive error on non-ok response", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(mockFetchOnce({ error: "nope" }, false, 404));
    await expect(fetchIssueWithChangelog("PROJ-X")).rejects.toThrow(/404/);
  });
});

describe("fetchComments", () => {
  it("maps v2 comment payload", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      mockFetchOnce({ comments: [{ author: { displayName: "Alice" }, created: "2026-06-06T00:00:00.000Z", body: "hi" }] }),
    );
    const comments = await fetchComments("PROJ-1");
    expect(comments).toEqual([{ author: "Alice", created: "2026-06-06T00:00:00.000Z", body: "hi" }]);
  });

  it("falls back to 'Unknown' when author displayName is absent", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      mockFetchOnce({ comments: [{ created: "2026-06-06T00:00:00.000Z", body: "hi" }] }),
    );
    const comments = await fetchComments("PROJ-1");
    expect(comments[0].author).toBe("Unknown");
  });

  it("coerces a non-string body to empty string", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      mockFetchOnce({ comments: [{ author: { displayName: "Alice" }, created: "2026-06-06T00:00:00.000Z", body: { type: "doc" } }] }),
    );
    const comments = await fetchComments("PROJ-1");
    expect(comments[0].body).toBe("");
  });
});
