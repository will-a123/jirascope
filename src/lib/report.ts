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
