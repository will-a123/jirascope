# Jirascope

Highlights status/assignee changes in Jira tickets over a date range, as a date-axis swimlane — built to spot where tickets stall or bounce in and out of QA / resolve-feedback stages.

Given a date range and a ticket input (a single key, a comma/space-separated list, or a JQL filter), for each ticket it shows: status at the start of the range, every status change inside the range (with who made it and when), the final status, the assignee timeline, and an optional AI summary of in-range comments.

## Setup

1. `npm install`
2. Copy `.env.example` to `.env.local` and fill in:
   - `JIRA_BASE_URL` — e.g. `https://yourco.atlassian.net`
   - `JIRA_EMAIL` + `JIRA_TOKEN` — an Atlassian API token from https://id.atlassian.com/manage-profile/security/api-tokens
   - `ANTHROPIC_API_KEY` — only needed if you enable comment summaries
   - `SUMMARY_MODEL` — default `claude-haiku-4-5`; try `claude-sonnet-4-6` or `claude-opus-4-8` if summaries are weak
   - `MAX_TICKETS` — JQL result cap (default 100)
3. `npm run dev`, open http://localhost:3333

## Usage

Pick an input mode (single key / list / JQL), a date range, and optionally enable comment
summaries. Click any swimlane row to drill into per-block detail (each block shows the status,
✎ who changed it, and @ the assignee during that block) plus the comment summary.

## Architecture

Single Next.js app. The browser calls one route, `POST /api/report`, which holds the Jira and
Anthropic credentials server-side and orchestrates: resolve input → keys, fetch each issue's
changelog + comments, reconstruct the per-ticket view model with pure logic
(`src/lib/changelog-model.ts`), and optionally summarize comments. A browser cannot call the
Jira Cloud API directly (CORS) and must never hold the tokens — hence the server route.

## Test

`npm test` — pure-logic and component tests run with mocked Jira/Anthropic (no network).

## Manual smoke test (requires a real `.env.local`)

`npm run dev`, then in the browser:

1. **Single key** — a ticket you know moved status in the last month. Confirm the swimlane
   renders one block per status, with widths matching the durations (a wide block = a stall).
2. **Row click** — confirm the detail shows each status change with author and the assignee.
3. **Summarize comments** — enable it on a ticket with discussion; confirm a 1–2 sentence
   summary appears.
4. **JQL** returning several tickets — confirm rows align on the shared date axis and the date
   header + left gutter stay fixed while scrolling.

If the changelog looks wrong at the range edges, recheck the boundary convention: a transition
exactly at the range start counts as the starting state; one exactly at the range end counts
as in-range.

## Scope

Covers **status + assignee + comments** — deliberately not the full Jira Activity firehose
(priority/labels/sprint/story-point changes, worklog, etc. are out of scope) to keep the
stalling signal clean. See `docs/superpowers/specs/2026-06-14-jira-change-highlighter-design.md`.
