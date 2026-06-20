// App settings with a swappable storage backend. Today everything lives in
// localStorage; a future iteration will move to a real backend. Only the
// KeyValueStore implementation + the default below should need to change —
// the pure helpers operate on plain Settings objects and stay backend-agnostic.

export interface StatusColor {
  name: string;
  color: string;
}

export interface Settings {
  statusColors: StatusColor[];
}

export const EMPTY_SETTINGS: Settings = { statusColors: [] };

export interface KeyValueStore {
  read(key: string): string | null;
  write(key: string, value: string): void;
}

export const localStorageStore: KeyValueStore = {
  read: (k) => localStorage.getItem(k),
  write: (k, v) => localStorage.setItem(k, v),
};

const KEY = "jirascope.settings";

export function loadSettings(store: KeyValueStore = localStorageStore): Settings {
  try {
    const raw = store.read(KEY);
    if (!raw) return EMPTY_SETTINGS;
    const parsed = JSON.parse(raw);
    if (parsed && Array.isArray(parsed.statusColors)) {
      return { statusColors: parsed.statusColors as StatusColor[] };
    }
    return EMPTY_SETTINGS;
  } catch {
    return EMPTY_SETTINGS;
  }
}

export function saveSettings(settings: Settings, store: KeyValueStore = localStorageStore): void {
  store.write(KEY, JSON.stringify(settings));
}

function sortByName(list: StatusColor[]): StatusColor[] {
  return [...list].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));
}

// Lowercased name -> color, for fast lookup when coloring bars.
export function statusColorMap(settings: Settings): Record<string, string> {
  const m: Record<string, string> = {};
  for (const s of settings.statusColors) m[s.name.toLowerCase()] = s.color;
  return m;
}

// Add any status names not already present (case-insensitive). Returns the SAME
// object reference when nothing was added, so callers can guard against redundant
// state updates / effect loops.
export function mergeStatuses(
  settings: Settings,
  names: string[],
  defaultColor: (name: string) => string,
): Settings {
  const have = new Set(settings.statusColors.map((s) => s.name.toLowerCase()));
  const additions: StatusColor[] = [];
  for (const raw of names) {
    const name = raw.trim();
    const key = name.toLowerCase();
    if (!key || have.has(key)) continue;
    have.add(key);
    additions.push({ name, color: defaultColor(name) });
  }
  if (additions.length === 0) return settings;
  // Preserve any user-defined order of existing statuses; append new ones
  // alphabetically (the default sort for fresh statuses).
  return { statusColors: [...settings.statusColors, ...sortByName(additions)] };
}

export function setStatusColor(settings: Settings, name: string, color: string): Settings {
  return { statusColors: settings.statusColors.map((s) => (s.name === name ? { ...s, color } : s)) };
}

export function renameStatus(settings: Settings, oldName: string, newName: string): Settings {
  const nn = newName.trim();
  if (!nn) return settings;
  // Keep position — renaming should not reorder the list.
  return { statusColors: settings.statusColors.map((s) => (s.name === oldName ? { ...s, name: nn } : s)) };
}

export function addStatus(settings: Settings, name: string, color: string): Settings {
  const nn = name.trim();
  if (!nn || settings.statusColors.some((s) => s.name.toLowerCase() === nn.toLowerCase())) {
    return settings;
  }
  return { statusColors: [...settings.statusColors, { name: nn, color }] };
}

// Persist an explicit ordering (after a drag-reorder).
export function reorderStatuses(settings: Settings, statusColors: StatusColor[]): Settings {
  return { statusColors };
}
