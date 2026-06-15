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
