import { describe, it, expect } from "vitest";
import {
  loadSettings,
  saveSettings,
  statusColorMap,
  mergeStatuses,
  setStatusColor,
  renameStatus,
  addStatus,
  EMPTY_SETTINGS,
  type Settings,
  type KeyValueStore,
} from "./settings-store";

function memStore(initial: Record<string, string> = {}): KeyValueStore {
  const data = { ...initial };
  return {
    read: (k) => (k in data ? data[k] : null),
    write: (k, v) => {
      data[k] = v;
    },
  };
}

const grey = () => "#888888";

describe("load/save", () => {
  it("returns empty settings when nothing stored", () => {
    expect(loadSettings(memStore())).toEqual(EMPTY_SETTINGS);
  });

  it("round-trips through the store", () => {
    const store = memStore();
    const s: Settings = { statusColors: [{ name: "QA", color: "#fff" }] };
    saveSettings(s, store);
    expect(loadSettings(store)).toEqual(s);
  });

  it("returns empty on corrupt data", () => {
    expect(loadSettings(memStore({ "jirascope.settings": "{bad" }))).toEqual(EMPTY_SETTINGS);
  });
});

describe("mergeStatuses", () => {
  it("adds unknown names with a default color, sorted alphabetically", () => {
    const out = mergeStatuses(EMPTY_SETTINGS, ["QA", "Done", "Backlog"], grey);
    expect(out.statusColors.map((s) => s.name)).toEqual(["Backlog", "Done", "QA"]);
    expect(out.statusColors.every((s) => s.color === "#888888")).toBe(true);
  });

  it("is case-insensitive, skips existing, and appends new after existing", () => {
    const existing: Settings = { statusColors: [{ name: "QA", color: "#111" }] };
    const out = mergeStatuses(existing, ["qa", "Done"], grey);
    expect(out.statusColors.map((s) => s.name)).toEqual(["QA", "Done"]); // existing order kept, new appended
    expect(out.statusColors.find((s) => s.name === "QA")?.color).toBe("#111"); // unchanged
  });

  it("returns the same reference when nothing is added", () => {
    const existing: Settings = { statusColors: [{ name: "QA", color: "#111" }] };
    expect(mergeStatuses(existing, ["QA"], grey)).toBe(existing);
  });
});

describe("setStatusColor / renameStatus / addStatus", () => {
  const base: Settings = { statusColors: [{ name: "QA", color: "#111" }, { name: "Done", color: "#222" }] };

  it("sets a color by name", () => {
    expect(setStatusColor(base, "QA", "#abc").statusColors.find((s) => s.name === "QA")?.color).toBe("#abc");
  });

  it("renames in place without reordering", () => {
    const out = renameStatus(base, "QA", "Review");
    expect(out.statusColors.map((s) => s.name)).toEqual(["Review", "Done"]);
  });

  it("adds a new status, ignoring duplicates", () => {
    expect(addStatus(base, "Blocked", "#333").statusColors).toHaveLength(3);
    expect(addStatus(base, "qa", "#333")).toBe(base); // dup → unchanged
    expect(addStatus(base, "  ", "#333")).toBe(base); // blank → unchanged
  });
});

describe("statusColorMap", () => {
  it("builds a lowercased name -> color map", () => {
    const s: Settings = { statusColors: [{ name: "In Review", color: "#abc" }] };
    expect(statusColorMap(s)).toEqual({ "in review": "#abc" });
  });
});
