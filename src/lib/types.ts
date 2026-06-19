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
    issuetype?: { name: string } | null;
    priority?: { name: string } | null;
    description?: unknown; // ADF object (v3) or string (v2) or null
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
  issueType?: string | null;
  priority?: string | null;
  description?: string | null;
  statusAtStart: string | null;
  statusChanges: StatusChange[];
  finalStatus: string | null;
  assigneeTimeline: AssigneeBlock[];
  commentSummary: string | null;
  comments: CommentItem[];
  browseUrl?: string | null;
  error?: string;
}
