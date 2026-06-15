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

  const text = (msg.content as Array<{ type: string; text?: string }>).find(
    (b) => b.type === "text",
  );
  return text?.text?.trim() ?? null;
}
