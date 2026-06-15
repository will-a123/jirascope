# Jirascope — Jira Ticket Change Highlighter

**Date:** 2026-06-14
**Status:** Approved design, pending implementation plan

## Goal

A small Next.js webapp that, given a date range and a ticket input (single key, list of
keys, or a JQL filter), shows how each ticket's **status** and **assignee** moved during
that window — so a user can spot where tickets stall or bounce in and out of QA / resolve-
feedback stages.

The primary visualization is a **date-axis swimlane**: one row per ticket on a shared date
axis, colored blocks showing time-in-status (a wide block = a stall), with the status-change
author and the assignee folded into each block. Clicking a row expands a single-ticket
drill-down with full per-block detail and a comment summary.

## Scope

In scope, per ticket:

- Ticket id
- Ticket summary
- Create date
- Assignee (current)
- Status at the beginning of the time range
- List of all status changes inside the range (with timestamp + who made each change)
- Final status at the end of the range
- Assignee timeline across the range (who owned it when)
- A brief AI summary of comments made inside the range

**Explicitly out of scope** (decided deliberately): the rest of Jira's "Activity" view —
other changelog field changes (priority, labels, components, fix version, sprint, story
points, description edits, attachments, issue links) and worklog entries. The report is
status/assignee/comment-focused to keep the stalling signal clean. This boundary is a
known limitation, not an oversight; revisit if the firehose becomes necessary.

## Authentication & hosting

- **Jira Cloud**, authenticated with **email + API token** (HTTP Basic) held server-side.
- A backend is mandatory regardless of how "small" the app is: the browser cannot call the
  Jira Cloud REST API directly (CORS), and must never hold the Jira token or the Anthropic
  key.

Environment variables (in `.env`, gitignored):

- `JIRA_BASE_URL` — e.g. `https://yourco.atlassian.net`
- `JIRA_EMAIL`
- `JIRA_TOKEN`
- `ANTHROPIC_API_KEY`
- `SUMMARY_MODEL` — model id for the comment summary. Default `claude-haiku-4-5`.
  Swap to `claude-sonnet-4-6` or `claude-opus-4-8` without code changes to compare quality
  vs. cost. (Comment summarization is a simple single-shot task, so Haiku is the expected
  starting point.)

## Architecture

```
Browser (React / Next.js pages)
  → Next.js API routes (server-side; hold JIRA_TOKEN + ANTHROPIC_API_KEY)
     → Jira Cloud REST v3   (issue + changelog + comments)
     → Anthropic API        (comment summary)
```

Single Next.js app. React renders the UI and calls same-origin `/api` routes; the routes do
all secret-bearing outbound calls.

## Components / units

Each unit has one clear purpose and is testable in isolation.

- **`jira-client`** (server) — thin wrapper over the Jira REST calls. Knows base URL + auth
  header. Functions: `resolveKeys(input)`, `fetchIssueWithChangelog(key)`,
  `fetchChangelogPage(key, startAt)`, `fetchComments(key)`. No business logic.
- **`changelog-model`** (server, **pure**) — the core. Takes a raw issue + changelog +
  `[start, end]` and produces the per-ticket view model (below). No I/O. Heavily unit-tested.
- **`comment-summary`** (server) — takes in-range comments, calls the model named by
  `SUMMARY_MODEL` (default `claude-haiku-4-5`; thinking off, **no `effort` param** since that
  errors on Haiku, one call per ticket), returns a 1–2 sentence gist. Returns raw comments
  alongside the summary so nothing is hidden.
- **API routes** — `/api/resolve` (input → keys) and `/api/ticket` (key + range → view
  model). Orchestrate the units, cap concurrency, isolate per-ticket errors.
- **UI** — `SwimlaneGrid` (multi-ticket, shared sticky date axis + frozen left gutter),
  `TicketRow`, `TicketDetail` (single-ticket drill-down), input form.

## Data flow

1. User submits: date range + input (single key / comma list / JQL) + "summarize comments"
   toggle.
2. `/api/resolve` → list of issue keys. JQL via `POST /rest/api/3/search/jql`; list/single
   parsed directly. Paginate JQL results; **cap total count and surface a warning when the
   result set is truncated** (no silent truncation).
3. `/api/ticket` per key → `GET /rest/api/3/issue/{key}?expand=changelog` plus
   `/rest/api/3/issue/{key}/comment`. Concurrency-capped (~5 in flight).
4. Server computes the view model via `changelog-model`; if the toggle is on, calls
   `comment-summary`. Returns JSON per ticket.
5. React renders the multi-ticket swimlane; a row click expands the single-ticket detail.

## The changelog reconstruction (core algorithm)

Source: `changelog.histories[]`. Each history entry carries `created` (timestamp),
`author`, and `items[]`. Relevant items:

- `field == "status"` → carries `fromString` / `toString` (status display names)
- `field == "assignee"` → carries `from` / `to` (account ids) and `fromString` / `toString`
  (display names)

Collect status transitions sorted ascending by `created`. Given range `[start, end]`:

- **Status at range start** = `toString` of the last transition with `created ≤ start`. If
  no transition is at or before `start`, use the earliest transition's `fromString` (the
  ticket's original status). If there are no status transitions at all, use the issue's
  current status.
- **Status changes in range** = transitions with `start < created ≤ end`, each rendered as
  `{ at, by, from, to }`.
- **Final status at range end** = `toString` of the last transition with `created ≤ end`;
  if none, the start-status value computed above.
- **Assignee timeline** = the same reconstruction applied to `assignee` items, producing
  contiguous blocks of `{ from, to, assignee, start, end }` ownership across the range.

**Boundary convention:** range is half-open at the start, closed at the end — a transition
exactly at `start` counts as the starting state, a transition exactly at `end` counts as
in-range. Applied consistently across all four computations.

**Changelog pagination:** the `expand=changelog` payload caps at ~100 histories. When
`changelog.total` exceeds the returned `maxResults`, fall back to the paginated
`GET /rest/api/3/issue/{key}/changelog` endpoint and accumulate all pages before running the
reconstruction.

## Comment summary

`GET /rest/api/3/issue/{key}/comment`, filter `created` within `[start, end]`. Send the
in-range comments (author + plaintext body) to the `SUMMARY_MODEL` (default
`claude-haiku-4-5`) with thinking disabled and no `effort` param, one call per ticket,
prompting for a 1–2 sentence gist of what happened in the discussion. The model id is read
from env at request time so it can be swapped (Haiku → Sonnet → Opus) to compare quality vs.
cost without redeploying. Both the summary and the raw in-range comment list are returned to
the client.

## Visualization

- **Multi-ticket swimlane** (landing view): one row per ticket, all aligned to one shared
  date axis. Left gutter shows `id`, `summary`, `start-status → end-status · current
  assignee`. Status blocks are colored; block width = time-in-status (wide = stall). Scanning
  the QA / Reopened colors down the page surfaces team-wide stall patterns.
- **Frozen gutter + sticky date header**: `position: sticky` — the top date row pins to the
  top and the left ticket gutter pins to the left, so both stay on screen during vertical or
  horizontal scroll. The corner cell pins to both.
- **Single-ticket detail** (row expand): each status block carries status name, ✎ who made
  the change, and @ the assignee during that block; an assignee lane below; plus the comment
  summary. Narrow blocks truncate with a hover tooltip for full detail.
- **Status colors** derive from Jira status categories (To Do / In Progress / Done) with
  special-case colors for QA and Reopened states.

## Error handling

- **Per-ticket isolation**: a bad key (404, no permission) renders as an error row and does
  not abort the batch.
- **Jira 429**: surface rate-limit errors with retry guidance; respect `Retry-After`.
- **Env validation**: missing or invalid `JIRA_*` / `ANTHROPIC_API_KEY` produces a clear
  startup/config error rather than an opaque 500.
- **Truncated result sets**: when JQL returns more than the cap, show how many were dropped.

## Testing

- **`changelog-model`** is pure logic over JSON — test hard with TDD. Fixture changelogs
  cover: no transitions; all transitions before range; all after; straddling the boundary;
  exact-boundary transitions at `start` and `end`; assignee-only changes; multi-page
  changelog reconstruction.
- **API routes** get thin integration tests against mocked Jira responses (success, 404,
  429, truncated JQL).
- **UI** gets component tests for `SwimlaneGrid` rendering and the sticky-header / frozen-
  gutter behavior, plus the row-expand interaction.

## Known limitations

- Activity coverage is limited to status + assignee + comments (see Scope).
- Comment summary depends on the Anthropic API and incurs per-run cost; it is opt-in via the
  toggle.
- JQL result sets are capped; very large filters are truncated with a warning.
