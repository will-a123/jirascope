import { describe, it, expect, vi, beforeEach } from "vitest";

const createMock = vi.fn();
vi.mock("@anthropic-ai/sdk", () => ({
  default: class {
    messages = { create: createMock };
  },
}));

import { summarizeComments } from "./comment-summary";
import type { CommentItem, DateRange } from "./types";

const range: DateRange = { start: "2026-06-05T00:00:00.000Z", end: "2026-06-10T00:00:00.000Z" };

beforeEach(() => {
  createMock.mockReset();
  process.env.ANTHROPIC_API_KEY = "sk-test";
  delete process.env.SUMMARY_MODEL;
});

const c = (created: string, body: string): CommentItem => ({ author: "Alice", created, body });

describe("summarizeComments", () => {
  it("returns null when no comments fall in range", async () => {
    const out = await summarizeComments([c("2026-06-01T00:00:00.000Z", "early")], range);
    expect(out).toBeNull();
    expect(createMock).not.toHaveBeenCalled();
  });

  it("calls the default model (haiku) with in-range comments", async () => {
    createMock.mockResolvedValueOnce({ content: [{ type: "text", text: "QA found a regression." }] });
    const out = await summarizeComments([c("2026-06-06T00:00:00.000Z", "regression in checkout")], range);
    expect(out).toBe("QA found a regression.");
    expect(createMock).toHaveBeenCalledOnce();
    const arg = createMock.mock.calls[0][0];
    expect(arg.model).toBe("claude-haiku-4-5");
    expect(arg.messages[0].content).toContain("regression in checkout");
  });

  it("honors SUMMARY_MODEL override", async () => {
    process.env.SUMMARY_MODEL = "claude-sonnet-4-6";
    createMock.mockResolvedValueOnce({ content: [{ type: "text", text: "x" }] });
    await summarizeComments([c("2026-06-06T00:00:00.000Z", "hi")], range);
    expect(createMock.mock.calls[0][0].model).toBe("claude-sonnet-4-6");
  });
});
