// Builds a browse URL for a Jira issue from the public base URL. The base must
// be exposed as NEXT_PUBLIC_JIRA_BASE_URL (client-readable); returns null when
// unset so callers can render plain text instead of a broken link.
export function ticketUrl(key: string): string | null {
  const base = process.env.NEXT_PUBLIC_JIRA_BASE_URL;
  if (!base) return null;
  return `${base.replace(/\/+$/, "")}/browse/${encodeURIComponent(key)}`;
}
