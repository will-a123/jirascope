"use client";

import { useEffect, useMemo, useState } from "react";
import type { TicketViewModel, DateRange } from "@/lib/types";
import { SwimlaneGrid } from "@/components/SwimlaneGrid";
import { TicketDetail } from "@/components/TicketDetail";
import { QuerySidebar } from "@/components/QuerySidebar";
import { ResultsToolbar } from "@/components/ResultsToolbar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ThemeToggle } from "@/components/ThemeToggle";
import { SettingsPanel } from "@/components/SettingsPanel";
import { JqlChat } from "@/components/JqlChat";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { statusColor } from "@/lib/swimlane";
import {
  loadSettings,
  saveSettings,
  mergeStatuses,
  setStatusColor,
  renameStatus,
  addStatus,
  reorderStatuses,
  statusColorMap,
  EMPTY_SETTINGS,
  type Settings,
} from "@/lib/settings-store";
import { controlCls } from "@/lib/ui";
import { resolveRange, DATE_PRESETS, type DatePreset } from "@/lib/date-presets";
import {
  applyFilterSort,
  toggleFilter,
  EMPTY_FILTERS,
  type Filters,
  type Sort,
  type Facet,
} from "@/lib/ticket-filter-sort";
import {
  loadQueries,
  addQuery,
  removeQuery,
  renameQuery,
  saveAll,
  defaultTitle,
  type SavedQuery,
  type QueryMode,
} from "@/lib/saved-queries";

interface ReportResponse {
  tickets: TicketViewModel[];
  truncated: boolean;
  total: number;
  error?: string;
}

const COLLAPSE_KEY = "jirascope.sidebarCollapsed";
const CONTROLS_KEY = "jirascope.controlsCollapsed";

const MODE_LABEL: Record<QueryMode, string> = { single: "Single", list: "List", jql: "JQL" };

export default function Home() {
  const [mode, setMode] = useState<QueryMode>("single");
  const [value, setValue] = useState("");
  const [datePreset, setDatePreset] = useState<DatePreset>("last7");
  const [start, setStart] = useState("2026-06-01");
  const [end, setEnd] = useState("2026-06-14");
  const [summarize, setSummarize] = useState(false);
  const [onlyChanged, setOnlyChanged] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ReportResponse | null>(null);
  const [ranRange, setRanRange] = useState<DateRange | null>(null);
  const [selected, setSelected] = useState<string | null>(null);

  const [queries, setQueries] = useState<SavedQuery[]>([]);
  const [collapsed, setCollapsed] = useState(false);
  const [controlsCollapsed, setControlsCollapsed] = useState(false);
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [sort, setSort] = useState<Sort>({ field: "key", dir: "asc" });
  const [settings, setSettings] = useState<Settings>(EMPTY_SETTINGS);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [showChat, setShowChat] = useState(false);

  // localStorage is client-only — read after mount.
  useEffect(() => {
    setQueries(loadQueries());
    setCollapsed(localStorage.getItem(COLLAPSE_KEY) === "1");
    setControlsCollapsed(localStorage.getItem(CONTROLS_KEY) === "1");
    setSettings(loadSettings());
  }, []);

  // Collect statuses from each run and add any new ones to settings.
  useEffect(() => {
    if (!result) return;
    const names: string[] = [];
    for (const t of result.tickets) {
      if (t.statusAtStart) names.push(t.statusAtStart);
      if (t.finalStatus) names.push(t.finalStatus);
      for (const c of t.statusChanges) {
        if (c.from) names.push(c.from);
        if (c.to) names.push(c.to);
      }
    }
    setSettings((prev) => {
      const next = mergeStatuses(prev, names, (n) => statusColor(n));
      if (next !== prev) saveSettings(next);
      return next;
    });
  }, [result]);

  function updateSettings(fn: (s: Settings) => Settings) {
    setSettings((prev) => {
      const next = fn(prev);
      if (next !== prev) saveSettings(next);
      return next;
    });
  }

  const statusColors = statusColorMap(settings);

  function toggleCollapsed() {
    setCollapsed((c) => {
      const next = !c;
      localStorage.setItem(COLLAPSE_KEY, next ? "1" : "0");
      return next;
    });
  }

  function toggleControls() {
    setControlsCollapsed((c) => {
      const next = !c;
      localStorage.setItem(CONTROLS_KEY, next ? "1" : "0");
      return next;
    });
  }

  function handleSave(title: string) {
    setQueries(addQuery({ title, mode, value, datePreset, customStart: start, customEnd: end, summarize }));
  }

  function handleLoad(q: SavedQuery) {
    setMode(q.mode);
    setValue(q.value);
    setDatePreset(q.datePreset);
    setStart(q.customStart || start);
    setEnd(q.customEnd || end);
    setSummarize(q.summarize);
  }

  function handleDelete(id: string) {
    setQueries(removeQuery(id));
  }

  function handleRename(id: string, title: string) {
    setQueries(renameQuery(id, title));
  }

  function handleReorder(next: SavedQuery[]) {
    setQueries(saveAll(next));
  }

  async function run(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setResult(null);
    setSelected(null);
    setFilters(EMPTY_FILTERS);
    const range = resolveRange(datePreset, { start, end });
    setRanRange(range);
    try {
      const res = await fetch("/api/report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode, value, start: range.start, end: range.end, summarize }),
      });
      const data = (await res.json()) as ReportResponse;
      if (!res.ok) {
        setError(data.error ?? `Request failed (${res.status})`);
      } else {
        setResult(data);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Request failed");
    } finally {
      setLoading(false);
    }
  }

  const selectedVm = result?.tickets.find((t) => t.key === selected) ?? null;

  const displayed = useMemo(() => {
    if (!result) return [];
    const list = applyFilterSort(result.tickets, filters, sort);
    if (!onlyChanged) return list;
    // "Show only changed tickets": keep tickets with an in-range status change OR
    // created inside the range; keep error rows so fetch failures stay visible.
    const startMs = ranRange ? Date.parse(ranRange.start) : 0;
    const endMs = ranRange ? Date.parse(ranRange.end) : 0;
    return list.filter((t) => {
      if (t.error || t.statusChanges.length > 0) return true;
      const c = Date.parse(t.created);
      return ranRange != null && c >= startMs && c <= endMs;
    });
  }, [result, filters, sort, onlyChanged, ranRange]);

  function handleToggleFilter(facet: Facet, value: string) {
    setFilters((f) => toggleFilter(f, facet, value));
  }

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <QuerySidebar
        queries={queries}
        collapsed={collapsed}
        onToggle={toggleCollapsed}
        onLoad={handleLoad}
        onDelete={handleDelete}
        onRename={handleRename}
        onReorder={handleReorder}
        onSave={handleSave}
        defaultTitle={defaultTitle(mode, value)}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <main className="min-w-0 flex-1 p-6">
        <div className="mb-3 flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/jirascope-logo.svg" alt="" className="size-7" />
          <h1 className="text-2xl font-semibold tracking-tight">Jirascope</h1>
          <Button variant="ghost" size="sm" type="button" onClick={toggleControls}>
            {controlsCollapsed ? "▸ Show controls" : "▾ Hide controls"}
          </Button>
          {controlsCollapsed && value.trim() && (
            <span className="truncate text-sm text-muted-foreground">
              {MODE_LABEL[mode]}: {value.trim().slice(0, 60)} · {DATE_PRESETS.find((p) => p.id === datePreset)?.label}
            </span>
          )}
          <div className="ml-auto">
            <ThemeToggle />
          </div>
        </div>

        {!controlsCollapsed && (
          <Card className="mb-5 p-4">
            <form onSubmit={run} className="grid gap-3">
              <div className="flex flex-wrap items-center gap-3 text-sm">
                <label className="flex items-center gap-1">
                  Input:
                  <select value={mode} onChange={(e) => setMode(e.target.value as QueryMode)} className={controlCls}>
                    <option value="single">Single key</option>
                    <option value="list">List of keys</option>
                    <option value="jql">JQL</option>
                  </select>
                </label>
                <label className="flex items-center gap-1">
                  Range:
                  <select value={datePreset} onChange={(e) => setDatePreset(e.target.value as DatePreset)} className={controlCls}>
                    {DATE_PRESETS.map((p) => (
                      <option key={p.id} value={p.id}>{p.label}</option>
                    ))}
                  </select>
                </label>
                {datePreset === "custom" && (
                  <>
                    <label className="flex items-center gap-1">From <input type="date" value={start} onChange={(e) => setStart(e.target.value)} className={controlCls} /></label>
                    <label className="flex items-center gap-1">To <input type="date" value={end} onChange={(e) => setEnd(e.target.value)} className={controlCls} /></label>
                  </>
                )}
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={summarize} onChange={(e) => setSummarize(e.target.checked)} className="size-4 accent-primary" />
                  Summarize comments
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={onlyChanged} onChange={(e) => setOnlyChanged(e.target.checked)} className="size-4 accent-primary" />
                  Show only changed tickets
                </label>
              </div>
              <textarea
                value={value}
                onChange={(e) => setValue(e.target.value)}
                placeholder={mode === "jql" ? "project = PROJ AND status = QA" : "PROJ-123 (or comma/space separated)"}
                rows={2}
                className={`${controlCls} h-auto w-full py-2 font-mono`}
              />
              <div className="flex items-center gap-2">
                <Button type="submit" disabled={loading} className="w-36">
                  {loading ? "Loading…" : "Run report"}
                </Button>
                <Button type="button" variant="outline" onClick={() => setShowChat((v) => !v)}>
                  ✨ JQL assistant
                </Button>
              </div>
              {showChat && (
                <JqlChat
                  onApply={(jql) => {
                    setMode("jql");
                    setValue(jql);
                  }}
                  onClose={() => setShowChat(false)}
                />
              )}
            </form>
          </Card>
        )}

        {error && (
          <div className="mb-3 rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
          </div>
        )}
        {result?.truncated && (
          <div className="mb-3 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-800">
            Showing {result.tickets.length} of {result.total}+ tickets (truncated — narrow your JQL).
          </div>
        )}

        {result && result.tickets.length > 0 && (
          <ResultsToolbar
            tickets={result.tickets}
            filters={filters}
            onToggleFilter={handleToggleFilter}
            onClearFilters={() => setFilters(EMPTY_FILTERS)}
            sort={sort}
            onSortChange={setSort}
            shown={displayed.length}
            total={result.tickets.length}
          />
        )}
        {result && ranRange && displayed.length > 0 && (
          <SwimlaneGrid
            tickets={displayed}
            range={ranRange}
            selectedKey={selected}
            onSelect={setSelected}
            statusColors={statusColors}
            maxHeight={selectedVm ? "45vh" : "75vh"}
          />
        )}
        {result && result.tickets.length === 0 && !error && (
          <div className="text-sm text-muted-foreground">No tickets matched.</div>
        )}
        {result && result.tickets.length > 0 && displayed.length === 0 && (
          <div className="text-sm text-muted-foreground">No tickets match the current filters.</div>
        )}
        {selectedVm && ranRange && <TicketDetail vm={selectedVm} range={ranRange} statusColors={statusColors} />}
      </main>

      <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Settings</DialogTitle>
          </DialogHeader>
          <SettingsPanel
            statuses={settings.statusColors}
            onSetColor={(name, color) => updateSettings((s) => setStatusColor(s, name, color))}
            onRename={(oldName, newName) => updateSettings((s) => renameStatus(s, oldName, newName))}
            onAdd={(name, color) => updateSettings((s) => addStatus(s, name, color))}
            onReorder={(list) => updateSettings((s) => reorderStatuses(s, list))}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
