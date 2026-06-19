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
      // More pages remain beyond the cap; exact total is unknowable without defeating the cap, so report a floor (UI shows it as "N+").
      return { keys, total: Math.max(total, keys.length + 1), truncated: true };
    }
  }
  return { keys, total, truncated: total > keys.length };
}

export async function fetchIssueWithChangelog(
  key: string,
): Promise<{ issue: RawIssue; histories: RawHistory[] }> {
  const res = await jiraGet(
    `/rest/api/3/issue/${encodeURIComponent(key)}?expand=changelog&fields=summary,created,status,assignee,issuetype,priority,description`,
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
    if (page.values.length === 0) break;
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
