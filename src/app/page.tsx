"use client";

import { useEffect, useMemo, useState } from "react";
import type { TicketViewModel, DateRange } from "@/lib/types";
import { SwimlaneGrid } from "@/components/SwimlaneGrid";
import { TicketDetail } from "@/components/TicketDetail";
import { QuerySidebar } from "@/components/QuerySidebar";
import { ResultsToolbar } from "@/components/ResultsToolbar";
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

  // localStorage is client-only — read after mount.
  useEffect(() => {
    setQueries(loadQueries());
    setCollapsed(localStorage.getItem(COLLAPSE_KEY) === "1");
    setControlsCollapsed(localStorage.getItem(CONTROLS_KEY) === "1");
  }, []);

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

  const displayed = useMemo(
    () => (result ? applyFilterSort(result.tickets, filters, sort) : []),
    [result, filters, sort],
  );

  function handleToggleFilter(facet: Facet, value: string) {
    setFilters((f) => toggleFilter(f, facet, value));
  }

  return (
    <div style={{ display: "flex", minHeight: "100vh" }}>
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
      />

      <main style={{ flex: 1, padding: 24, minWidth: 0 }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 12, marginBottom: controlsCollapsed ? 12 : 0 }}>
          <h1 style={{ margin: 0 }}>Jirascope</h1>
          <button type="button" onClick={toggleControls} style={{ cursor: "pointer" }}>
            {controlsCollapsed ? "▸ Show controls" : "▾ Hide controls"}
          </button>
          {controlsCollapsed && value.trim() && (
            <span style={{ color: "#6b778c", fontSize: 13, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {MODE_LABEL[mode]}: {value.trim().slice(0, 60)} · {DATE_PRESETS.find((p) => p.id === datePreset)?.label}
            </span>
          )}
        </div>
        {!controlsCollapsed && (
        <form onSubmit={run} style={{ display: "grid", gap: 10, margin: "12px 0 20px" }}>
          <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
            <label>
              Input:&nbsp;
              <select value={mode} onChange={(e) => setMode(e.target.value as QueryMode)}>
                <option value="single">Single key</option>
                <option value="list">List of keys</option>
                <option value="jql">JQL</option>
              </select>
            </label>
            <label>
              Range:&nbsp;
              <select value={datePreset} onChange={(e) => setDatePreset(e.target.value as DatePreset)}>
                {DATE_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>{p.label}</option>
                ))}
              </select>
            </label>
            {datePreset === "custom" && (
              <>
                <label>From <input type="date" value={start} onChange={(e) => setStart(e.target.value)} /></label>
                <label>To <input type="date" value={end} onChange={(e) => setEnd(e.target.value)} /></label>
              </>
            )}
            <label><input type="checkbox" checked={summarize} onChange={(e) => setSummarize(e.target.checked)} /> Summarize comments</label>
          </div>
          <textarea
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder={mode === "jql" ? "project = PROJ AND status = QA" : "PROJ-123 (or comma/space separated)"}
            rows={2}
            style={{ width: "100%", fontFamily: "monospace" }}
          />
          <button type="submit" disabled={loading} style={{ width: 140 }}>
            {loading ? "Loading…" : "Run report"}
          </button>
        </form>
        )}

        {error && <div style={{ color: "#de350b", marginBottom: 12 }}>Error: {error}</div>}
        {result?.truncated && (
          <div style={{ color: "#974f0c", marginBottom: 12 }}>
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
            maxHeight={selectedVm ? "45vh" : "75vh"}
          />
        )}
        {result && result.tickets.length === 0 && !error && (
          <div style={{ color: "#6b778c" }}>No tickets matched.</div>
        )}
        {result && result.tickets.length > 0 && displayed.length === 0 && (
          <div style={{ color: "#6b778c" }}>No tickets match the current filters.</div>
        )}
        {selectedVm && ranRange && <TicketDetail vm={selectedVm} range={ranRange} />}
      </main>
    </div>
  );
}
