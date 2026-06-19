import type {
  RawIssue,
  RawHistory,
  DateRange,
  StatusChange,
  TicketViewModel,
} from "./types";
import { descriptionText } from "./adf";

const ms = (iso: string): number => Date.parse(iso);

interface Transition {
  at: string;
  by: string;
  from: string | null;
  to: string | null;
}

function extractTransitions(histories: RawHistory[], field: string): Transition[] {
  const out: Transition[] = [];
  for (const h of histories) {
    for (const item of h.items) {
      if (item.field !== field) continue;
      // Guard against the inherited Object.prototype.toString when the key is
      // absent; `?? ""` would not catch a function.
      const toVal = typeof item.toString === "string" ? item.toString : null;
      const fromVal = typeof item.fromString === "string" ? item.fromString : null;
      out.push({
        at: h.created,
        by: h.author?.displayName ?? "Unknown",
        from: fromVal,
        to: toVal,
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
    .map((t) => ({ at: t.at, by: t.by, from: t.from, to: t.to ?? "" }));

  const preEnd = statusTx.filter((t) => ms(t.at) <= endMs);
  const finalStatus = preEnd.length > 0 ? preEnd[preEnd.length - 1].to : statusAtStart;

  const assigneeTimeline = buildAssigneeTimeline(issue, statusTx, histories, range);

  return {
    key: issue.key,
    summary: issue.fields.summary,
    created: issue.fields.created,
    currentAssignee: issue.fields.assignee?.displayName ?? null,
    issueType: issue.fields.issuetype?.name ?? null,
    priority: issue.fields.priority?.name ?? null,
    description: descriptionText(issue.fields.description),
    statusAtStart,
    statusChanges,
    finalStatus,
    assigneeTimeline,
  };
}

function buildAssigneeTimeline(
  issue: RawIssue,
  _statusTx: Transition[],
  histories: RawHistory[],
  range: DateRange,
): TicketViewModel["assigneeTimeline"] {
  const startMs = ms(range.start);
  const endMs = ms(range.end);
  const tx = extractTransitions(histories, "assignee");

  // Assignee at start: last transition at-or-before start -> `to`;
  // else earliest transition's `from`; else current assignee.
  let current: string | null;
  const preStart = tx.filter((t) => ms(t.at) <= startMs);
  if (preStart.length > 0) {
    current = preStart[preStart.length - 1].to;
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
    current = t.to;
  }
  blocks.push({ assignee: current, start: cursor, end: range.end });
  return blocks;
}
