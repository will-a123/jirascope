import { describe, it, expect, beforeEach } from "vitest";
import { ticketUrl } from "./jira-links";

beforeEach(() => {
  delete process.env.NEXT_PUBLIC_JIRA_BASE_URL;
});

describe("ticketUrl", () => {
  it("returns null when no base URL is configured", () => {
    expect(ticketUrl("PROJ-1")).toBeNull();
  });

  it("builds a browse URL and strips trailing slashes from the base", () => {
    process.env.NEXT_PUBLIC_JIRA_BASE_URL = "https://x.atlassian.net/";
    expect(ticketUrl("PROJ-1")).toBe("https://x.atlassian.net/browse/PROJ-1");
  });
});
