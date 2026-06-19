import { describe, it, expect } from "vitest";
import { descriptionText } from "./adf";

describe("descriptionText", () => {
  it("returns null for null/undefined", () => {
    expect(descriptionText(null)).toBeNull();
    expect(descriptionText(undefined)).toBeNull();
  });

  it("passes through a plain string (v2)", () => {
    expect(descriptionText("  hello world  ")).toBe("hello world");
  });

  it("returns null for an empty string", () => {
    expect(descriptionText("   ")).toBeNull();
  });

  it("extracts text from an ADF doc with paragraphs", () => {
    const adf = {
      type: "doc",
      content: [
        { type: "paragraph", content: [{ type: "text", text: "First line." }] },
        { type: "paragraph", content: [{ type: "text", text: "Second line." }] },
      ],
    };
    expect(descriptionText(adf)).toBe("First line.\nSecond line.");
  });

  it("handles hardBreak and nested marks/text", () => {
    const adf = {
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [
            { type: "text", text: "a" },
            { type: "hardBreak" },
            { type: "text", text: "b" },
          ],
        },
      ],
    };
    expect(descriptionText(adf)).toBe("a\nb");
  });

  it("returns null when ADF has no text", () => {
    expect(descriptionText({ type: "doc", content: [] })).toBeNull();
  });
});
