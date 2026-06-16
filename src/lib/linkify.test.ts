import { describe, it, expect } from "vitest";
import { linkify } from "./linkify";

describe("linkify", () => {
  it("returns a single text segment when there are no links", () => {
    expect(linkify("just text")).toEqual([{ type: "text", text: "just text" }]);
  });

  it("parses a markdown link with surrounding text", () => {
    expect(linkify("see [the docs](https://x.com/d) now")).toEqual([
      { type: "text", text: "see " },
      { type: "link", text: "the docs", href: "https://x.com/d" },
      { type: "text", text: " now" },
    ]);
  });

  it("autolinks a bare URL", () => {
    expect(linkify("go to https://x.com/page")).toEqual([
      { type: "text", text: "go to " },
      { type: "link", text: "https://x.com/page", href: "https://x.com/page" },
    ]);
  });

  it("keeps trailing punctuation out of a bare URL", () => {
    expect(linkify("see https://x.com.")).toEqual([
      { type: "text", text: "see " },
      { type: "link", text: "https://x.com", href: "https://x.com" },
      { type: "text", text: "." },
    ]);
  });

  it("handles multiple links", () => {
    const out = linkify("[a](https://a.com) and https://b.com");
    expect(out).toEqual([
      { type: "link", text: "a", href: "https://a.com" },
      { type: "text", text: " and " },
      { type: "link", text: "https://b.com", href: "https://b.com" },
    ]);
  });

  it("leaves an empty string as a single empty text segment", () => {
    expect(linkify("")).toEqual([{ type: "text", text: "" }]);
  });
});
