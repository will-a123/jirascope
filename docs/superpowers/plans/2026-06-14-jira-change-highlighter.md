# Jira Ticket Change Highlighter Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Next.js webapp that, for a date range and a ticket input (single key, comma list, or JQL), renders a date-axis swimlane of each ticket's status + assignee movement, with an optional AI summary of in-range comments.

**Architecture:** Single Next.js (App Router, TypeScript) app. The browser calls one same-origin route, `/api/report`, which holds the Jira and Anthropic credentials and orchestrates: resolve input → keys, fetch each issue's changelog + comments, reconstruct the per-ticket view model with pure logic, optionally summarize comments. The reconstruction is a pure function tested hard with TDD.

**Tech Stack:** Next.js 15 (App Router), TypeScript, React, Vitest + @testing-library/react (jsdom), `@anthropic-ai/sdk`, native `fetch` for Jira REST.

---

## File Structure

- `package.json`, `tsconfig.json`, `next.config.mjs`, `vitest.config.mts`, `vitest.setup.ts` — scaffold
- `.env.example` — documents required env vars
- `src/lib/types.ts` — shared TypeScript types (view model, raw Jira shapes)
- `src/lib/changelog-model.ts` — **pure** reconstruction logic (the core)
- `src/lib/changelog-model.test.ts`
- `src/lib/jira-client.ts` — Jira REST wrapper (resolve keys, fetch issue+changelog, comments)
- `src/lib/jira-client.test.ts`
- `src/lib/comment-summary.ts` — Anthropic call, model from `SUMMARY_MODEL`
- `src/lib/comment-summary.test.ts`
- `src/lib/report.ts` — orchestrator: keys → per-ticket view models, concurrency-capped, per-ticket error isolation
- `src/lib/report.test.ts`
- `src/app/api/report/route.ts` — single POST route wrapping `report.ts`
- `src/app/page.tsx` — input form + results container (client component)
- `src/components/SwimlaneGrid.tsx` — multi-ticket swimlane, sticky date header + frozen gutter
- `src/components/SwimlaneGrid.test.tsx`
- `src/components/TicketDetail.tsx` — single-ticket drill-down
- `src/lib/swimlane.ts` — pure helpers: build status blocks, position %, status color
- `src/lib/swimlane.test.ts`

> Note: the spec described `/api/resolve` and `/api/ticket` as illustrative units. This plan implements them as library functions (`resolveKeys`, `buildTicketReport`) behind one `/api/report` route — fewer round-trips, concurrency stays server-side. Same behavior.

---

### Task 0: Scaffold project

**Files:**
- Create: `package.json`, `tsconfig.json`, `next.config.mjs`, `vitest.config.mts`, `vitest.setup.ts`, `.env.example`, `src/app/layout.tsx`, `src/app/page.tsx` (stub)

- [ ] **Step 1: Create `package.json`**

```json
{
  "name": "jirascope",
  "version": "0.1.0",
  "private": true,
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "test": "vitest run",
    "test:watch": "vitest"
  },
  "dependencies": {
    "@anthropic-ai/sdk": "^0.40.0",
    "next": "^15.1.0",
    "react": "^19.0.0",
    "react-dom": "^19.0.0"
  },
  "devDependencies": {
    "@testing-library/jest-dom": "^6.6.0",
    "@testing-library/react": "^16.1.0",
    "@types/node": "^22.0.0",
    "@types/react": "^19.0.0",
    "@types/react-dom": "^19.0.0",
    "@vitejs/plugin-react": "^4.3.0",
    "jsdom": "^25.0.0",
    "typescript": "^5.7.0",
    "vitest": "^2.1.0"
  }
}
```

- [ ] **Step 2: Create `tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["dom", "dom.iterable", "ES2022"],
    "allowJs": false,
    "skipLibCheck": true,
    "strict": true,
    "noEmit": true,
    "esModuleInterop": true,
    "module": "esnext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "preserve",
    "incremental": true,
    "plugins": [{ "name": "next" }],
    "paths": { "@/*": ["./src/*"] }
  },
  "include": ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
  "exclude": ["node_modules"]
}
```

- [ ] **Step 3: Create `next.config.mjs`**

```js
/** @type {import('next').NextConfig} */
const nextConfig = {};
export default nextConfig;
```

- [ ] **Step 4: Create `vitest.config.mts`**

```ts
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    setupFiles: ["./vitest.setup.ts"],
    globals: true,
  },
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
});
```

- [ ] **Step 5: Create `vitest.setup.ts`**

```ts
import "@testing-library/jest-dom/vitest";
```

- [ ] **Step 6: Create `.env.example`**

```bash
# Jira Cloud
JIRA_BASE_URL=https://yourco.atlassian.net
JIRA_EMAIL=you@yourco.com
JIRA_TOKEN=your-atlassian-api-token

# Anthropic
ANTHROPIC_API_KEY=sk-ant-...

# Comment summary model — swap to compare quality vs cost.
# Options: claude-haiku-4-5 (default), claude-sonnet-4-6, claude-opus-4-8
SUMMARY_MODEL=claude-haiku-4-5

# Max tickets a JQL query may return before truncating
MAX_TICKETS=100
```

- [ ] **Step 7: Create `src/app/layout.tsx`**

```tsx
export const metadata = { title: "Jirascope" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", margin: 0 }}>{children}</body>
    </html>
  );
}
```

- [ ] **Step 8: Create `src/app/page.tsx` stub**

```tsx
export default function Home() {
  return <main style={{ padding: 24 }}>Jirascope</main>;
}
```

- [ ] **Step 9: Install and verify**

Run: `npm install && npx tsc --noEmit && npm test`
Expected: install succeeds, `tsc` clean, `vitest` reports "No test files found" (exit 0 is fine; if it errors on no tests, that's resolved in Task 1).

- [ ] **Step 10: Commit**

```bash
git add -A
git commit -m "chore: scaffold Next.js + TypeScript + Vitest"
```

---

### Task 1: Shared types

**Files:**
- Create: `src/lib/types.ts`

- [ ] **Step 1: Write the types**

```ts
// Raw Jira shapes (only the fields we read)
export interface RawChangeItem {
  field: string;
  from: string | null;
  to: string | null;
  fromString: string | null;
  toString: string | null;
}

export interface RawHistory {
  created: string; // ISO timestamp
  author?: { displayName?: string };
  items: RawChangeItem[];
}

export interface RawIssue {
  key: string;
  fields: {
    summary: string;
    created: string;
    status: { name: string };
    assignee: { displayName: string } | null;
  };
  changelog?: { histories: RawHistory[]; total?: number; maxResults?: number };
}

export interface RawComment {
  author?: { displayName?: string };
  created: string;
  body: string; // REST v2 returns a plain string body
}

// Domain model
export interface DateRange {
  start: string; // ISO
  end: string; // ISO
}

export interface StatusChange {
  at: string;
  by: string;
  from: string | null;
  to: string;
}

export interface AssigneeBlock {
  assignee: string | null;
  start: string;
  end: string;
}

export interface CommentItem {
  author: string;
  created: string;
  body: string;
}

export interface TicketViewModel {
  key: string;
  summary: string;
  created: string;
  currentAssignee: string | null;
  statusAtStart: string | null;
  statusChanges: StatusChange[];
  finalStatus: string | null;
  assigneeTimeline: AssigneeBlock[];
  commentSummary: string | null;
  comments: CommentItem[];
  error?: string;
}
```

- [ ] **Step 2: Verify it compiles**

Run: `npx tsc --noEmit`
Expected: clean (no output).

- [ ] **Step 3: Commit**

```bash
git add src/lib/types.ts
git commit -m "feat: add shared domain and Jira types"
```

---

### Task 2: Changelog reconstruction — status

**Files:**
- Create: `src/lib/changelog-model.ts`, `src/lib/changelog-model.test.ts`

Boundary convention: range is **half-open at start, closed at end**. A transition exactly at `start` counts toward the starting state; a transition exactly at `end` counts as in-range.

- [ ] **Step 1: Write the failing tests**

```ts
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
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/lib/changelog-model.test.ts`
Expected: FAIL — "buildTicketModel is not exported" / module not found.

- [ ] **Step 3: Write minimal implementation**

```ts
import type {
  RawIssue,
  RawHistory,
  DateRange,
  StatusChange,
  TicketViewModel,
} from "./types";

const ms = (iso: string): number => Date.parse(iso);

interface Transition {
  at: string;
  by: string;
  from: string | null;
  to: string;
}

function extractTransitions(histories: RawHistory[], field: string): Transition[] {
  const out: Transition[] = [];
  for (const h of histories) {
    for (const item of h.items) {
      if (item.field !== field) continue;
      out.push({
        at: h.created,
        by: h.author?.displayName ?? "Unknown",
        from: item.fromString,
        to: item.toString ?? "",
      });
    }
  }
  return out.sort((a, b) => ms(a.at) - ms(b.at));
}

export function buildTicketModel(
  issue: RawIssue,
  histories: RawHistory[],
  range: DateRange,
): Omit<TicketViewModel, "commentSummary" | "comments" | "error"> {
  const startMs = ms(range.start);
  const endMs = ms(range.end);

  const statusTx = extractTransitions(histories, "status");

  // statusAtStart: last transition at-or-before start → its `to`;
  // else earliest transition's `from`; else current status.
  let statusAtStart: string | null;
  const preStart = statusTx.filter((t) => ms(t.at) <= startMs);
  if (preStart.length > 0) {
    statusAtStart = preStart[preStart.length - 1].to;
  } else if (statusTx.length > 0) {
    statusAtStart = statusTx[0].from;
  } else {
    statusAtStart = issue.fields.status.name;
  }

  const statusChanges: StatusChange[] = statusTx
    .filter((t) => ms(t.at) > startMs && ms(t.at) <= endMs)
    .map((t) => ({ at: t.at, by: t.by, from: t.from, to: t.to }));

  const preEnd = statusTx.filter((t) => ms(t.at) <= endMs);
  const finalStatus = preEnd.length > 0 ? preEnd[preEnd.length - 1].to : statusAtStart;

  // Assignee timeline (filled in Task 3)
  const assigneeTimeline = buildAssigneeTimeline(issue, statusTx, histories, range);

  return {
    key: issue.key,
    summary: issue.fields.summary,
    created: issue.fields.created,
    currentAssignee: issue.fields.assignee?.displayName ?? null,
    statusAtStart,
    statusChanges,
    finalStatus,
    assigneeTimeline,
  };
}

// Placeholder replaced with real logic in Task 3.
function buildAssigneeTimeline(
  _issue: RawIssue,
  _statusTx: Transition[],
  _histories: RawHistory[],
  _range: DateRange,
): TicketViewModel["assigneeTimeline"] {
  return [];
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/lib/changelog-model.test.ts`
Expected: PASS (all status tests green).

- [ ] **Step 5: Commit**

```bash
git add src/lib/changelog-model.ts src/lib/changelog-model.test.ts
git commit -m "feat: reconstruct status timeline from changelog"
```

---

### Task 3: Changelog reconstruction — assignee timeline

**Files:**
- Modify: `src/lib/changelog-model.ts`, `src/lib/changelog-model.test.ts`

- [ ] **Step 1: Add failing tests**

Append to `src/lib/changelog-model.test.ts`:

```ts
function assigneeHistory(created: string, from: string | null, to: string | null): RawHistory {
  return {
    created,
    items: [{ field: "assignee", from: null, to: null, fromString: from, toString: to }],
  };
}

describe("buildTicketModel assignee timeline", () => {
  it("no assignee changes: single block of current assignee across range", () => {
    const vm = buildTicketModel(issue("In Progress", "Alice"), [], range);
    expect(vm.assigneeTimeline).toEqual([
      { assignee: "Alice", start: range.start, end: range.end },
    ]);
  });

  it("change before range sets the starting assignee", () => {
    const h = [assigneeHistory("2026-06-02T00:00:00.000Z", null, "Alice")];
    const vm = buildTicketModel(issue("In Progress", "Alice"), h, range);
    expect(vm.assigneeTimeline).toEqual([
      { assignee: "Alice", start: range.start, end: range.end },
    ]);
  });

  it("in-range reassignment splits into two blocks clipped to range", () => {
    const h = [
      assigneeHistory("2026-06-02T00:00:00.000Z", null, "Alice"),
      assigneeHistory("2026-06-07T00:00:00.000Z", "Alice", "Bob"),
    ];
    const vm = buildTicketModel(issue("In Progress", "Bob"), h, range);
    expect(vm.assigneeTimeline).toEqual([
      { assignee: "Alice", start: "2026-06-05T00:00:00.000Z", end: "2026-06-07T00:00:00.000Z" },
      { assignee: "Bob", start: "2026-06-07T00:00:00.000Z", end: "2026-06-10T00:00:00.000Z" },
    ]);
  });

  it("unassignment is represented as a null block", () => {
    const h = [
      assigneeHistory("2026-06-02T00:00:00.000Z", null, "Alice"),
      assigneeHistory("2026-06-07T00:00:00.000Z", "Alice", null),
    ];
    const vm = buildTicketModel(issue("In Progress", null), h, range);
    expect(vm.assigneeTimeline).toEqual([
      { assignee: "Alice", start: "2026-06-05T00:00:00.000Z", end: "2026-06-07T00:00:00.000Z" },
      { assignee: null, start: "2026-06-07T00:00:00.000Z", end: "2026-06-10T00:00:00.000Z" },
    ]);
  });
});
```

- [ ] **Step 2: Run to verify failure**

Run: `npx vitest run src/lib/changelog-model.test.ts`
Expected: FAIL — assignee tests fail (timeline returns `[]`).

- [ ] **Step 3: Replace the placeholder with real logic**

In `src/lib/changelog-model.ts`, replace the entire `buildAssigneeTimeline` placeholder function with:

```ts
function buildAssigneeTimeline(
  issue: RawIssue,
  _statusTx: Transition[],
  histories: RawHistory[],
  range: DateRange,
): TicketViewModel["assigneeTimeline"] {
  const startMs = ms(range.start);
  const endMs = ms(range.end);
  const tx = extractTransitions(histories, "assignee");

  // Assignee at start: last transition at-or-before start → `to`;
  // else earliest transition's `from`; else current assignee.
  let current: string | null;
  const preStart = tx.filter((t) => ms(t.at) <= startMs);
  if (preStart.length > 0) {
    current = preStart[preStart.length - 1].to || null;
  } else if (tx.length > 0) {
    current = tx[0].from;
  } else {
    current = issue.fields.assignee?.displayName ?? null;
  }

  const inRange = tx.filter((t) => ms(t.at) > startMs && ms(t.at) <= endMs);
  const blocks: TicketViewModel["assigneeTimeline"] = [];
  let cursor = range.start;
  for (const t of inRange) {
    blocks.push({ assignee: current, start: cursor, end: t.at });
    cursor = t.at;
    current = t.to || null;
  }
  blocks.push({ assignee: current, start: cursor, end: range.end });
  return blocks;
}
```

Note: `extractTransitions` sets `to` to `""` for a `null` `toString`; the `|| null` above normalizes unassignment back to `null`.

- [ ] **Step 4: Run to verify pass**

Run: `npx vitest run src/lib/changelog-model.test.ts`
Expected: PASS (status + assignee tests green).

- [ ] **Step 5: Commit**

```bash
git add src/lib/changelog-model.ts src/lib/changelog-model.test.ts
git commit -m "feat: reconstruct assignee timeline from changelog"
```

---

### Task 4: Jira client

**Files:**
- Create: `src/lib/jira-client.ts`, `src/lib/jira-client.test.ts`

Uses REST v3 for issue + changelog, **REST v2 for comments** (v2 returns a plain-string `body`, avoiding ADF parsing).

- [ ] **Step 1: Write failing tests**

```ts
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
});
```

- [ ] **Step 2: Run to verify failure**

Run: `npx vitest run src/lib/jira-client.test.ts`
Expected: FAIL — functions not exported.

- [ ] **Step 3: Write implementation**

```ts
import type { RawIssue, RawHistory, CommentItem } from "./types";

export type ResolveInput =
  | { mode: "single"; value: string }
  | { mode: "list"; value: string }
  | { mode: "jql"; value: string };

export interface ResolveResult {
  keys: string[];
  total: number;
  truncated: boolean;
}

function baseUrl(): string {
  const u = process.env.JIRA_BASE_URL;
  if (!u) throw new Error("JIRA_BASE_URL is not set");
  return u.replace(/\/+$/, "");
}

function authHeader(): string {
  const email = process.env.JIRA_EMAIL;
  const token = process.env.JIRA_TOKEN;
  if (!email || !token) throw new Error("JIRA_EMAIL and JIRA_TOKEN must be set");
  return "Basic " + Buffer.from(`${email}:${token}`).toString("base64");
}

async function jiraGet(path: string): Promise<Response> {
  return fetch(`${baseUrl()}${path}`, {
    headers: { Authorization: authHeader(), Accept: "application/json" },
  });
}

async function okJson<T>(res: Response, what: string): Promise<T> {
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Jira ${what} failed: ${res.status} ${text.slice(0, 200)}`);
  }
  return (await res.json()) as T;
}

function maxTickets(): number {
  return Number(process.env.MAX_TICKETS ?? "100") || 100;
}

export async function resolveKeys(input: ResolveInput): Promise<ResolveResult> {
  if (input.mode === "single") {
    const k = input.value.trim();
    return { keys: k ? [k] : [], total: k ? 1 : 0, truncated: false };
  }
  if (input.mode === "list") {
    const keys = input.value.split(/[\s,]+/).map((s) => s.trim()).filter(Boolean);
    return { keys, total: keys.length, truncated: false };
  }
  // jql
  const cap = maxTickets();
  const keys: string[] = [];
  let token: string | undefined;
  let total = 0;
  for (;;) {
    const res = await fetch(`${baseUrl()}/rest/api/3/search/jql`, {
      method: "POST",
      headers: { Authorization: authHeader(), "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ jql: input.value, fields: ["key"], maxResults: 100, nextPageToken: token }),
    });
    const page = await okJson<{ issues: { key: string }[]; nextPageToken?: string; isLast?: boolean }>(res, "search");
    for (const i of page.issues) {
      total++;
      if (keys.length < cap) keys.push(i.key);
    }
    if (page.isLast || !page.nextPageToken) break;
    token = page.nextPageToken;
    if (keys.length >= cap) {
      // We've filled the cap; stop paging but mark truncated if more remain.
      // One extra check: if isLast wasn't set, there may be more — treat as truncated.
      return { keys, total: Math.max(total, keys.length + 1), truncated: true };
    }
  }
  return { keys, total, truncated: total > keys.length };
}

export async function fetchIssueWithChangelog(
  key: string,
): Promise<{ issue: RawIssue; histories: RawHistory[] }> {
  const res = await jiraGet(
    `/rest/api/3/issue/${encodeURIComponent(key)}?expand=changelog&fields=summary,created,status,assignee`,
  );
  const issue = await okJson<RawIssue>(res, `issue ${key}`);
  const cl = issue.changelog;
  let histories = cl?.histories ?? [];
  if (cl && cl.total != null && cl.maxResults != null && cl.total > cl.maxResults) {
    histories = await fetchAllChangelog(key);
  }
  return { issue, histories };
}

async function fetchAllChangelog(key: string): Promise<RawHistory[]> {
  const all: RawHistory[] = [];
  let startAt = 0;
  for (;;) {
    const res = await jiraGet(
      `/rest/api/3/issue/${encodeURIComponent(key)}/changelog?startAt=${startAt}&maxResults=100`,
    );
    const page = await okJson<{ values: RawHistory[]; total: number; startAt: number; maxResults: number; isLast?: boolean }>(res, `changelog ${key}`);
    all.push(...page.values);
    if (page.isLast || all.length >= page.total) break;
    startAt += page.maxResults;
  }
  return all;
}

export async function fetchComments(key: string): Promise<CommentItem[]> {
  const res = await jiraGet(`/rest/api/2/issue/${encodeURIComponent(key)}/comment`);
  const data = await okJson<{ comments: { author?: { displayName?: string }; created: string; body: string }[] }>(res, `comments ${key}`);
  return data.comments.map((c) => ({
    author: c.author?.displayName ?? "Unknown",
    created: c.created,
    body: typeof c.body === "string" ? c.body : "",
  }));
}
```

- [ ] **Step 4: Run to verify pass**

Run: `npx vitest run src/lib/jira-client.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/jira-client.ts src/lib/jira-client.test.ts
git commit -m "feat: add Jira REST client with changelog pagination"
```

---

### Task 5: Comment summary

**Files:**
- Create: `src/lib/comment-summary.ts`, `src/lib/comment-summary.test.ts`

- [ ] **Step 1: Write failing tests**

```ts
import { describe, it, expect, vi, beforeEach } from "vitest";

const createMock = vi.fn();
vi.mock("@anthropic-ai/sdk", () => ({
  default: class {
    messages = { create: createMock };
  },
}));

import { summarizeComments } from "./comment-summary";
import type { CommentItem, DateRange } from "./types";

const range: DateRange = { start: "2026-06-05T00:00:00.000Z", end: "2026-06-10T00:00:00.000Z" };

beforeEach(() => {
  createMock.mockReset();
  process.env.ANTHROPIC_API_KEY = "sk-test";
  delete process.env.SUMMARY_MODEL;
});

const c = (created: string, body: string): CommentItem => ({ author: "Alice", created, body });

describe("summarizeComments", () => {
  it("returns null when no comments fall in range", async () => {
    const out = await summarizeComments([c("2026-06-01T00:00:00.000Z", "early")], range);
    expect(out).toBeNull();
    expect(createMock).not.toHaveBeenCalled();
  });

  it("calls the default model (haiku) with in-range comments", async () => {
    createMock.mockResolvedValueOnce({ content: [{ type: "text", text: "QA found a regression." }] });
    const out = await summarizeComments([c("2026-06-06T00:00:00.000Z", "regression in checkout")], range);
    expect(out).toBe("QA found a regression.");
    expect(createMock).toHaveBeenCalledOnce();
    const arg = createMock.mock.calls[0][0];
    expect(arg.model).toBe("claude-haiku-4-5");
    expect(arg.messages[0].content).toContain("regression in checkout");
  });

  it("honors SUMMARY_MODEL override", async () => {
    process.env.SUMMARY_MODEL = "claude-sonnet-4-6";
    createMock.mockResolvedValueOnce({ content: [{ type: "text", text: "x" }] });
    await summarizeComments([c("2026-06-06T00:00:00.000Z", "hi")], range);
    expect(createMock.mock.calls[0][0].model).toBe("claude-sonnet-4-6");
  });
});
```

- [ ] **Step 2: Run to verify failure**

Run: `npx vitest run src/lib/comment-summary.test.ts`
Expected: FAIL — `summarizeComments` not exported.

- [ ] **Step 3: Write implementation**

```ts
import Anthropic from "@anthropic-ai/sdk";
import type { CommentItem, DateRange } from "./types";

const ms = (iso: string): number => Date.parse(iso);

export async function summarizeComments(
  comments: CommentItem[],
  range: DateRange,
): Promise<string | null> {
  const startMs = ms(range.start);
  const endMs = ms(range.end);
  const inRange = comments.filter((c) => ms(c.created) > startMs && ms(c.created) <= endMs);
  if (inRange.length === 0) return null;

  const model = process.env.SUMMARY_MODEL || "claude-haiku-4-5";
  const client = new Anthropic(); // reads ANTHROPIC_API_KEY from env

  const transcript = inRange
    .map((c) => `[${c.created}] ${c.author}: ${c.body}`)
    .join("\n");

  const prompt =
    "Summarize the following Jira ticket comments in 1-2 sentences. " +
    "Focus on what happened or what was decided. Be terse.\n\n" +
    transcript;

  // No `effort` param: it errors on Haiku 4.5. Thinking stays off (default).
  const msg = await client.messages.create({
    model,
    max_tokens: 200,
    messages: [{ role: "user", content: prompt }],
  });

  const text = msg.content.find((b): b is { type: "text"; text: string } => b.type === "text");
  return text?.text.trim() ?? null;
}
```

- [ ] **Step 4: Run to verify pass**

Run: `npx vitest run src/lib/comment-summary.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/comment-summary.ts src/lib/comment-summary.test.ts
git commit -m "feat: summarize in-range comments via configurable model"
```

---

### Task 6: Report orchestrator

**Files:**
- Create: `src/lib/report.ts`, `src/lib/report.test.ts`

- [ ] **Step 1: Write failing tests**

```ts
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
    expect(summarizeComments).not.toHaveBeenCalled(); // summarize=false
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
```

- [ ] **Step 2: Run to verify failure**

Run: `npx vitest run src/lib/report.test.ts`
Expected: FAIL — `buildReport` not exported.

- [ ] **Step 3: Write implementation**

```ts
import { resolveKeys, fetchIssueWithChangelog, fetchComments, type ResolveInput } from "./jira-client";
import { buildTicketModel } from "./changelog-model";
import { summarizeComments } from "./comment-summary";
import type { DateRange, TicketViewModel } from "./types";

export interface ReportResult {
  tickets: TicketViewModel[];
  truncated: boolean;
  total: number;
}

const CONCURRENCY = 5;

async function mapPool<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let i = 0;
  async function worker() {
    while (i < items.length) {
      const idx = i++;
      results[idx] = await fn(items[idx]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

async function buildOne(key: string, range: DateRange, summarize: boolean): Promise<TicketViewModel> {
  try {
    const { issue, histories } = await fetchIssueWithChangelog(key);
    const comments = await fetchComments(key);
    const base = buildTicketModel(issue, histories, range);
    const commentSummary = summarize ? await summarizeComments(comments, range) : null;
    return { ...base, comments, commentSummary };
  } catch (err) {
    return {
      key,
      summary: "",
      created: "",
      currentAssignee: null,
      statusAtStart: null,
      statusChanges: [],
      finalStatus: null,
      assigneeTimeline: [],
      commentSummary: null,
      comments: [],
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export async function buildReport(
  input: ResolveInput,
  range: DateRange,
  summarize: boolean,
): Promise<ReportResult> {
  const resolved = await resolveKeys(input);
  const tickets = await mapPool(resolved.keys, CONCURRENCY, (k) => buildOne(k, range, summarize));
  return { tickets, truncated: resolved.truncated, total: resolved.total };
}
```

- [ ] **Step 4: Run to verify pass**

Run: `npx vitest run src/lib/report.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/report.ts src/lib/report.test.ts
git commit -m "feat: orchestrate per-ticket report with concurrency and error isolation"
```

---

### Task 7: API route

**Files:**
- Create: `src/app/api/report/route.ts`

- [ ] **Step 1: Write the route**

```ts
import { NextResponse } from "next/server";
import { buildReport } from "@/lib/report";
import type { ResolveInput } from "@/lib/jira-client";

export const runtime = "nodejs";

interface ReportRequest {
  mode: "single" | "list" | "jql";
  value: string;
  start: string;
  end: string;
  summarize: boolean;
}

function missingEnv(): string | null {
  for (const k of ["JIRA_BASE_URL", "JIRA_EMAIL", "JIRA_TOKEN"]) {
    if (!process.env[k]) return k;
  }
  return null;
}

export async function POST(req: Request) {
  const missing = missingEnv();
  if (missing) {
    return NextResponse.json({ error: `Server misconfigured: ${missing} is not set` }, { status: 500 });
  }
  let body: ReportRequest;
  try {
    body = (await req.json()) as ReportRequest;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  if (!body.value?.trim()) {
    return NextResponse.json({ error: "Ticket input is required" }, { status: 400 });
  }
  if (!body.start || !body.end || Number.isNaN(Date.parse(body.start)) || Number.isNaN(Date.parse(body.end))) {
    return NextResponse.json({ error: "Valid start and end dates are required" }, { status: 400 });
  }
  if (body.summarize && !process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json({ error: "ANTHROPIC_API_KEY is not set but summaries were requested" }, { status: 500 });
  }

  const input = { mode: body.mode, value: body.value } as ResolveInput;
  try {
    const result = await buildReport(input, { start: body.start, end: body.end }, !!body.summarize);
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Report failed" },
      { status: 502 },
    );
  }
}
```

- [ ] **Step 2: Verify it compiles**

Run: `npx tsc --noEmit`
Expected: clean.

- [ ] **Step 3: Commit**

```bash
git add src/app/api/report/route.ts
git commit -m "feat: add /api/report route"
```

---

### Task 8: Swimlane pure helpers

**Files:**
- Create: `src/lib/swimlane.ts`, `src/lib/swimlane.test.ts`

- [ ] **Step 1: Write failing tests**

```ts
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
});
```

- [ ] **Step 2: Run to verify failure**

Run: `npx vitest run src/lib/swimlane.test.ts`
Expected: FAIL — exports missing.

- [ ] **Step 3: Write implementation**

```ts
import type { TicketViewModel, DateRange } from "./types";

const ms = (iso: string): number => Date.parse(iso);

export interface StatusBlock {
  status: string | null;
  start: string;
  end: string;
}

export function statusBlocks(vm: TicketViewModel, range: DateRange): StatusBlock[] {
  const points: { at: string; status: string | null }[] = [
    { at: range.start, status: vm.statusAtStart },
    ...vm.statusChanges.map((c) => ({ at: c.at, status: c.to })),
  ];
  const blocks: StatusBlock[] = [];
  for (let i = 0; i < points.length; i++) {
    const start = points[i].at;
    const end = i + 1 < points.length ? points[i + 1].at : range.end;
    blocks.push({ status: points[i].status, start, end });
  }
  return blocks;
}

export function positionPct(iso: string, range: DateRange): number {
  const span = ms(range.end) - ms(range.start);
  if (span <= 0) return 0;
  return ((ms(iso) - ms(range.start)) / span) * 100;
}

const PALETTE: Record<string, string> = {
  todo: "#8993a4",
  "in progress": "#4c9aff",
  "in review": "#a368ff",
  qa: "#ffab00",
  reopened: "#ff5630",
  done: "#36b37e",
};

export function statusColor(status: string | null): string {
  if (!status) return "#505f79";
  const key = status.toLowerCase();
  if (PALETTE[key]) return PALETTE[key];
  // Stable fallback color from a simple hash of the name.
  let h = 0;
  for (let i = 0; i < status.length; i++) h = (h * 31 + status.charCodeAt(i)) % 360;
  return `hsl(${h}, 45%, 50%)`;
}
```

- [ ] **Step 4: Run to verify pass**

Run: `npx vitest run src/lib/swimlane.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/swimlane.ts src/lib/swimlane.test.ts
git commit -m "feat: add swimlane geometry and color helpers"
```

---

### Task 9: SwimlaneGrid component

**Files:**
- Create: `src/components/SwimlaneGrid.tsx`, `src/components/SwimlaneGrid.test.tsx`

- [ ] **Step 1: Write failing tests**

```tsx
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
    render(<SwimlaneGrid tickets={tickets} range={range} onSelect={() => {}} />);
    expect(screen.getByText("PROJ-1")).toBeInTheDocument();
    expect(screen.getByText("First")).toBeInTheDocument();
    expect(screen.getByText("PROJ-2")).toBeInTheDocument();
  });

  it("shows the error on an error row", () => {
    render(<SwimlaneGrid tickets={tickets} range={range} onSelect={() => {}} />);
    expect(screen.getByText(/404 not found/)).toBeInTheDocument();
  });

  it("marks the date header and gutter as sticky", () => {
    const { container } = render(<SwimlaneGrid tickets={tickets} range={range} onSelect={() => {}} />);
    expect(container.querySelector('[data-testid="date-header"]')).toHaveStyle({ position: "sticky" });
    expect(container.querySelector('[data-testid="gutter-PROJ-1"]')).toHaveStyle({ position: "sticky" });
  });

  it("calls onSelect with the ticket key when a row is clicked", () => {
    const onSelect = vi.fn();
    render(<SwimlaneGrid tickets={tickets} range={range} onSelect={onSelect} />);
    fireEvent.click(screen.getByText("First"));
    expect(onSelect).toHaveBeenCalledWith("PROJ-1");
  });
});
```

- [ ] **Step 2: Run to verify failure**

Run: `npx vitest run src/components/SwimlaneGrid.test.tsx`
Expected: FAIL — component missing.

- [ ] **Step 3: Write implementation**

```tsx
"use client";

import type { TicketViewModel, DateRange } from "@/lib/types";
import { statusBlocks, positionPct, statusColor } from "@/lib/swimlane";

interface Props {
  tickets: TicketViewModel[];
  range: DateRange;
  onSelect: (key: string) => void;
}

const GUTTER = 230;

function dayTicks(range: DateRange): string[] {
  const out: string[] = [];
  const start = new Date(range.start);
  const end = new Date(range.end);
  const d = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate()));
  while (d.getTime() <= end.getTime()) {
    out.push(`${d.getUTCMonth() + 1}/${d.getUTCDate()}`);
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return out;
}

export function SwimlaneGrid({ tickets, range, onSelect }: Props) {
  const ticks = dayTicks(range);
  return (
    <div style={{ overflow: "auto", maxHeight: "70vh", border: "1px solid #ddd", fontSize: 13 }}>
      {/* Header row */}
      <div style={{ display: "flex", position: "sticky", top: 0, zIndex: 3, background: "#fff" }} data-testid="date-header">
        <div style={{ flex: `0 0 ${GUTTER}px`, position: "sticky", left: 0, zIndex: 4, background: "#fff", borderBottom: "1px solid #444", borderRight: "1px solid #eee", padding: 6, fontWeight: 700 }}>
          Ticket
        </div>
        <div style={{ position: "relative", flex: 1, borderBottom: "1px solid #444", display: "flex" }}>
          {ticks.map((t, i) => (
            <div key={i} style={{ flex: 1, textAlign: "center", fontSize: 10, color: "#6b778c", padding: "4px 0" }}>{t}</div>
          ))}
        </div>
      </div>

      {/* Ticket rows */}
      {tickets.map((vm) => (
        <div key={vm.key} style={{ display: "flex", borderBottom: "1px solid #eee", cursor: "pointer" }} onClick={() => onSelect(vm.key)}>
          <div
            data-testid={`gutter-${vm.key}`}
            style={{ flex: `0 0 ${GUTTER}px`, position: "sticky", left: 0, zIndex: 2, background: "#fff", borderRight: "1px solid #eee", padding: 7, boxSizing: "border-box" }}
          >
            <div style={{ fontWeight: 700, color: "#4c9aff" }}>{vm.key}</div>
            <div style={{ color: "#42526e", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{vm.summary || (vm.error ? "—" : "")}</div>
            {vm.error ? (
              <div style={{ color: "#de350b", fontSize: 11 }}>{vm.error}</div>
            ) : (
              <div style={{ color: "#6b778c", fontSize: 11 }}>
                {vm.statusAtStart ?? "?"} → {vm.finalStatus ?? "?"} · {vm.currentAssignee ?? "Unassigned"}
              </div>
            )}
          </div>
          <div style={{ position: "relative", flex: 1, minHeight: 34 }}>
            {!vm.error &&
              statusBlocks(vm, range).map((b, i) => {
                const left = positionPct(b.start, range);
                const width = positionPct(b.end, range) - left;
                return (
                  <div
                    key={i}
                    title={`${b.status ?? "?"} (${b.start} → ${b.end})`}
                    style={{
                      position: "absolute", left: `${left}%`, width: `${width}%`, top: 5, height: 24,
                      background: statusColor(b.status), color: "#fff", fontSize: 10, fontWeight: 600,
                      borderRadius: 3, overflow: "hidden", whiteSpace: "nowrap", padding: "4px 5px", boxSizing: "border-box",
                    }}
                  >
                    {b.status}
                  </div>
                );
              })}
          </div>
        </div>
      ))}
    </div>
  );
}
```

- [ ] **Step 4: Run to verify pass**

Run: `npx vitest run src/components/SwimlaneGrid.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/SwimlaneGrid.tsx src/components/SwimlaneGrid.test.tsx
git commit -m "feat: add multi-ticket swimlane with sticky header and frozen gutter"
```

---

### Task 10: TicketDetail drill-down

**Files:**
- Create: `src/components/TicketDetail.tsx`, `src/components/TicketDetail.test.tsx`

- [ ] **Step 1: Write failing tests**

```tsx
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
    expect(screen.getByText(/Bob/)).toBeInTheDocument();
  });

  it("renders the comment summary when present", () => {
    render(<TicketDetail vm={vm} range={range} />);
    expect(screen.getByText("QA found a bug.")).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run to verify failure**

Run: `npx vitest run src/components/TicketDetail.test.tsx`
Expected: FAIL — component missing.

- [ ] **Step 3: Write implementation**

```tsx
"use client";

import type { TicketViewModel, DateRange } from "@/lib/types";
import { statusBlocks, positionPct, statusColor } from "@/lib/swimlane";

interface Props {
  vm: TicketViewModel;
  range: DateRange;
}

export function TicketDetail({ vm, range }: Props) {
  if (vm.error) {
    return <div style={{ padding: 16, color: "#de350b" }}>{vm.key}: {vm.error}</div>;
  }
  return (
    <div style={{ padding: 16, borderTop: "2px solid #4c9aff", background: "#fafbfc" }}>
      <h3 style={{ margin: "0 0 4px" }}>{vm.key} — {vm.summary}</h3>
      <div style={{ color: "#6b778c", fontSize: 12, marginBottom: 12 }}>
        Created {vm.created} · now {vm.currentAssignee ?? "Unassigned"}
      </div>

      {/* Status swimlane with change author + assignee in each block */}
      <div style={{ position: "relative", height: 56, marginBottom: 16 }}>
        {statusBlocks(vm, range).map((b, i) => {
          const left = positionPct(b.start, range);
          const width = positionPct(b.end, range) - left;
          const change = vm.statusChanges.find((c) => c.at === b.start);
          const assignee = vm.assigneeTimeline.find(
            (a) => Date.parse(a.start) <= Date.parse(b.start) && Date.parse(a.end) >= Date.parse(b.end),
          )?.assignee;
          return (
            <div
              key={i}
              title={`${b.status ?? "?"} ${b.start} → ${b.end}`}
              style={{
                position: "absolute", left: `${left}%`, width: `${width}%`, top: 0, height: 50,
                background: statusColor(b.status), color: "#fff", borderRadius: 5, padding: "0 8px",
                boxSizing: "border-box", display: "flex", flexDirection: "column", justifyContent: "center", overflow: "hidden",
              }}
            >
              <span style={{ fontWeight: 700, fontSize: 12, whiteSpace: "nowrap" }}>{b.status}</span>
              <span style={{ fontSize: 10, whiteSpace: "nowrap" }}>
                {change ? `✎ ${change.by}` : "✎ —"}{assignee ? ` · @${assignee}` : ""}
              </span>
            </div>
          );
        })}
      </div>

      {/* Change list */}
      <ul style={{ fontSize: 13, paddingLeft: 18 }}>
        {vm.statusChanges.map((c, i) => (
          <li key={i}>{c.at}: {c.from ?? "?"} → {c.to} (by {c.by})</li>
        ))}
        {vm.statusChanges.length === 0 && <li style={{ color: "#6b778c" }}>No status changes in range</li>}
      </ul>

      {/* Comment summary + raw comments */}
      {vm.commentSummary && (
        <p style={{ fontStyle: "italic", color: "#172b4d" }}>{vm.commentSummary}</p>
      )}
      {vm.comments.length > 0 && (
        <details>
          <summary style={{ cursor: "pointer", fontSize: 12 }}>Raw comments ({vm.comments.length})</summary>
          <ul style={{ fontSize: 12 }}>
            {vm.comments.map((c, i) => (
              <li key={i}><strong>{c.author}</strong> ({c.created}): {c.body}</li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
```

- [ ] **Step 4: Run to verify pass**

Run: `npx vitest run src/components/TicketDetail.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/TicketDetail.tsx src/components/TicketDetail.test.tsx
git commit -m "feat: add single-ticket drill-down detail"
```

---

### Task 11: Page — form + results wiring

**Files:**
- Modify: `src/app/page.tsx`

- [ ] **Step 1: Replace the stub with the full page**

```tsx
"use client";

import { useState } from "react";
import type { TicketViewModel, DateRange } from "@/lib/types";
import { SwimlaneGrid } from "@/components/SwimlaneGrid";
import { TicketDetail } from "@/components/TicketDetail";

type Mode = "single" | "list" | "jql";

interface ReportResponse {
  tickets: TicketViewModel[];
  truncated: boolean;
  total: number;
  error?: string;
}

export default function Home() {
  const [mode, setMode] = useState<Mode>("single");
  const [value, setValue] = useState("");
  const [start, setStart] = useState("2026-06-01");
  const [end, setEnd] = useState("2026-06-14");
  const [summarize, setSummarize] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ReportResponse | null>(null);
  const [selected, setSelected] = useState<string | null>(null);

  const range: DateRange = {
    start: new Date(start + "T00:00:00.000Z").toISOString(),
    end: new Date(end + "T23:59:59.999Z").toISOString(),
  };

  async function run(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setResult(null);
    setSelected(null);
    try {
      const res = await fetch("/api/report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode, value, start: range.start, end: range.end, summarize }),
      });
      const data = (await res.json()) as ReportResponse;
      if (!res.ok) {
        setError(data.error ?? `Request failed (${res.status})`);
      } else {
        setResult(data);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Request failed");
    } finally {
      setLoading(false);
    }
  }

  const selectedVm = result?.tickets.find((t) => t.key === selected) ?? null;

  return (
    <main style={{ padding: 24, maxWidth: 1100, margin: "0 auto" }}>
      <h1>Jirascope</h1>
      <form onSubmit={run} style={{ display: "grid", gap: 10, marginBottom: 20 }}>
        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
          <label>
            Input:&nbsp;
            <select value={mode} onChange={(e) => setMode(e.target.value as Mode)}>
              <option value="single">Single key</option>
              <option value="list">List of keys</option>
              <option value="jql">JQL</option>
            </select>
          </label>
          <label>From <input type="date" value={start} onChange={(e) => setStart(e.target.value)} /></label>
          <label>To <input type="date" value={end} onChange={(e) => setEnd(e.target.value)} /></label>
          <label><input type="checkbox" checked={summarize} onChange={(e) => setSummarize(e.target.checked)} /> Summarize comments</label>
        </div>
        <textarea
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={mode === "jql" ? "project = PROJ AND status = QA" : "PROJ-123 (or comma/space separated)"}
          rows={2}
          style={{ width: "100%", fontFamily: "monospace" }}
        />
        <button type="submit" disabled={loading} style={{ width: 140 }}>
          {loading ? "Loading…" : "Run report"}
        </button>
      </form>

      {error && <div style={{ color: "#de350b", marginBottom: 12 }}>Error: {error}</div>}
      {result?.truncated && (
        <div style={{ color: "#974f0c", marginBottom: 12 }}>
          Showing {result.tickets.length} of {result.total}+ tickets (truncated — narrow your JQL).
        </div>
      )}

      {result && result.tickets.length > 0 && (
        <SwimlaneGrid tickets={result.tickets} range={range} onSelect={setSelected} />
      )}
      {selectedVm && <TicketDetail vm={selectedVm} range={range} />}
    </main>
  );
}
```

- [ ] **Step 2: Verify compile + full test suite**

Run: `npx tsc --noEmit && npm test`
Expected: `tsc` clean; all Vitest suites pass.

- [ ] **Step 3: Commit**

```bash
git add src/app/page.tsx
git commit -m "feat: wire input form, swimlane, and drill-down on the page"
```

---

### Task 12: Manual smoke test + README

**Files:**
- Create: `README.md`

- [ ] **Step 1: Write `README.md`**

```markdown
# Jirascope

Highlights status/assignee changes in Jira tickets over a date range, as a date-axis swimlane.

## Setup

1. `npm install`
2. Copy `.env.example` to `.env.local` and fill in:
   - `JIRA_BASE_URL`, `JIRA_EMAIL`, `JIRA_TOKEN` (Atlassian API token from id.atlassian.com)
   - `ANTHROPIC_API_KEY` (only needed if you use comment summaries)
   - `SUMMARY_MODEL` (default `claude-haiku-4-5`; try `claude-sonnet-4-6` if summaries are weak)
3. `npm run dev`, open http://localhost:3000

## Usage

Pick an input mode (single key / list / JQL), a date range, and optionally enable comment
summaries. Click any swimlane row to drill into per-block detail.

## Test

`npm test`
```

- [ ] **Step 2: Manual smoke test (requires real `.env.local`)**

Run: `npm run dev`, then in the browser:
1. Single key, a ticket you know moved status in the last month → confirm swimlane renders a block per status with widths matching the durations.
2. Click the row → confirm the detail shows each status change with author and the assignee.
3. Enable "Summarize comments" on a ticket with discussion → confirm a 1–2 sentence summary appears.
4. JQL returning several tickets → confirm rows align on the shared axis and the date header + gutter stay fixed while scrolling.

Expected: all four behave as described. If the changelog looks wrong at the range edges, recheck the boundary convention (transition at `start` = starting state; at `end` = in-range).

- [ ] **Step 3: Commit**

```bash
git add README.md
git commit -m "docs: add README with setup and usage"
```

---

## Notes for the implementer

- **Boundary convention is load-bearing.** Half-open at start, closed at end. Every `ms(t) <= startMs` / `ms(t) > startMs && ms(t) <= endMs` / `ms(t) <= endMs` comparison encodes it. Don't "simplify" these.
- **Comments use REST v2** deliberately (plain-string body). Don't switch to v3 without adding ADF-to-text parsing.
- **No `effort` param on the summary call** — it 400s on Haiku 4.5, which is the default model.
- **Per-ticket error isolation** lives in `buildOne`'s try/catch — a thrown fetch becomes an `error` field, never a failed batch.
