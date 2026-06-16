import type { DatePreset } from "./date-presets";

export type QueryMode = "single" | "list" | "jql";

export interface SavedQuery {
  id: string;
  title: string;
  mode: QueryMode;
  value: string;
  datePreset: DatePreset;
  customStart: string;
  customEnd: string;
  summarize: boolean;
}

const KEY = "jirascope.savedQueries";

export function loadQueries(): SavedQuery[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedQuery[]) : [];
  } catch {
    return [];
  }
}

function persist(queries: SavedQuery[]): void {
  localStorage.setItem(KEY, JSON.stringify(queries));
}

function newId(): string {
  const c = globalThis.crypto;
  if (c && typeof c.randomUUID === "function") return c.randomUUID();
  return `q_${Date.now()}_${Math.round(Math.random() * 1e9)}`;
}

export function addQuery(query: Omit<SavedQuery, "id">): SavedQuery[] {
  const next = [...loadQueries(), { ...query, id: newId() }];
  persist(next);
  return next;
}

export function removeQuery(id: string): SavedQuery[] {
  const next = loadQueries().filter((q) => q.id !== id);
  persist(next);
  return next;
}

export function renameQuery(id: string, title: string): SavedQuery[] {
  const next = loadQueries().map((q) => (q.id === id ? { ...q, title } : q));
  persist(next);
  return next;
}

// Persist an explicit ordering (used after a drag-reorder).
export function saveAll(queries: SavedQuery[]): SavedQuery[] {
  persist(queries);
  return queries;
}

// Pure array move: returns a copy with the item at `from` relocated to `to`.
export function move<T>(arr: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= arr.length || to >= arr.length) {
    return arr.slice();
  }
  const copy = arr.slice();
  const [item] = copy.splice(from, 1);
  copy.splice(to, 0, item);
  return copy;
}

export function defaultTitle(mode: QueryMode, value: string): string {
  const label = mode === "single" ? "Single" : mode === "list" ? "List" : "JQL";
  const snippet = value.trim().slice(0, 32);
  return snippet ? `${label}: ${snippet}` : label;
}
