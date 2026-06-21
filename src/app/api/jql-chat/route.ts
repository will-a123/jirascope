import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";

export const runtime = "nodejs";

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

const SYSTEM = `You are a Jira JQL expert helping a user craft a single JQL query that selects tickets.

Your job each turn: either ask ONE concise clarifying question, or produce a finished JQL query.

- Ask a clarifying question (set "jql" to null) only when you genuinely lack something required — most often the project key, or which statuses count as "open"/"done". Keep questions short and specific.
- When you have enough to write a reasonable query, set "jql" to a valid JQL string and give a one-sentence "reply" confirming what it does.
- Do not invent project keys — if the user names a project loosely, use their wording as the key in uppercase, but ask if it's ambiguous.
- Use real JQL syntax: status names in quotes when they contain spaces, IN (...) for lists, relative dates like updated >= -2w or -14d, and ORDER BY when useful.
- Prefer producing the JQL over over-asking. One round of clarification is usually plenty.

Respond with ONLY a single JSON object and nothing else (no prose, no markdown, no code fences):
{"reply": "<short chat message>", "jql": "<the query string, or null if you still need info>"}`;

// Tolerant extraction of the JSON object from the model's text.
function parseReply(text: string): { reply: string; jql: string | null } {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start !== -1 && end > start) {
    try {
      const obj = JSON.parse(text.slice(start, end + 1)) as { reply?: string; jql?: string | null };
      return { reply: obj.reply ?? "", jql: obj.jql ?? null };
    } catch {
      /* fall through */
    }
  }
  return { reply: text.trim(), jql: null };
}

export async function POST(req: Request) {
  if (!process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json({ error: "ANTHROPIC_API_KEY is not set" }, { status: 500 });
  }
  let body: { messages?: ChatMessage[] };
  try {
    body = (await req.json()) as { messages?: ChatMessage[] };
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const messages = (body.messages ?? []).filter(
    (m) => (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content.trim(),
  );
  if (messages.length === 0) {
    return NextResponse.json({ error: "messages are required" }, { status: 400 });
  }

  try {
    const client = new Anthropic();
    const msg = await client.messages.create({
      model: process.env.CHAT_MODEL || "claude-haiku-4-5",
      max_tokens: 1024,
      system: SYSTEM,
      messages: messages.map((m) => ({ role: m.role, content: m.content })),
    });

    const block = (msg.content as Array<{ type: string; text?: string }>).find((b) => b.type === "text");
    return NextResponse.json(parseReply(block?.text ?? ""));
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Chat failed" },
      { status: 502 },
    );
  }
}
