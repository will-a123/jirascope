import { describe, it, expect, beforeEach } from "vitest";
import { loadQueries, addQuery, removeQuery, defaultTitle, type SavedQuery } from "./saved-queries";

const base: Omit<SavedQuery, "id"> = {
  title: "My query",
  mode: "jql",
  value: "project = PROJ",
  datePreset: "last7",
  customStart: "2026-06-01",
  customEnd: "2026-06-10",
  summarize: false,
};

beforeEach(() => localStorage.clear());

describe("saved-queries CRUD", () => {
  it("loads empty array when nothing stored", () => {
    expect(loadQueries()).toEqual([]);
  });

  it("adds a query with a generated id and persists it", () => {
    const after = addQuery(base);
    expect(after).toHaveLength(1);
    expect(after[0].id).toBeTruthy();
    expect(after[0].title).toBe("My query");
    expect(loadQueries()).toHaveLength(1);
  });

  it("adds multiple and removes by id", () => {
    addQuery(base);
    const two = addQuery({ ...base, title: "Second" });
    expect(two).toHaveLength(2);
    const targetId = two[0].id;
    const after = removeQuery(targetId);
    expect(after).toHaveLength(1);
    expect(after[0].title).toBe("Second");
    expect(loadQueries()).toHaveLength(1);
  });

  it("survives corrupt storage by returning []", () => {
    localStorage.setItem("jirascope.savedQueries", "{not json");
    expect(loadQueries()).toEqual([]);
  });
});

describe("defaultTitle", () => {
  it("combines a mode label with the first 32 chars of the value", () => {
    expect(defaultTitle("single", "PROJ-123")).toBe("Single: PROJ-123");
    expect(defaultTitle("list", "A-1, A-2")).toBe("List: A-1, A-2");
    const long = "project = PROJ AND status = QA AND assignee = bob";
    expect(defaultTitle("jql", long)).toBe("JQL: project = PROJ AND status = QA A"); // first 32 chars of value
  });

  it("falls back to just the label when value is blank", () => {
    expect(defaultTitle("jql", "   ")).toBe("JQL");
  });
});
