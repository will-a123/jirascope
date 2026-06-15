"use client";

import { useState } from "react";
import type { TicketViewModel, DateRange } from "@/lib/types";
import { SwimlaneGrid } from "@/components/SwimlaneGrid";
import { TicketDetail } from "@/components/TicketDetail";

type Mode = "single" | "list" | "jql";

interface ReportResponse {
  tickets: TicketViewModel[];
  truncated: boolean;
  total: number;
  error?: string;
}

export default function Home() {
  const [mode, setMode] = useState<Mode>("single");
  const [value, setValue] = useState("");
  const [start, setStart] = useState("2026-06-01");
  const [end, setEnd] = useState("2026-06-14");
  const [summarize, setSummarize] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ReportResponse | null>(null);
  const [selected, setSelected] = useState<string | null>(null);

  const range: DateRange = {
    start: new Date(start + "T00:00:00.000Z").toISOString(),
    end: new Date(end + "T23:59:59.999Z").toISOString(),
  };

  async function run(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setResult(null);
    setSelected(null);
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

  return (
    <main style={{ padding: 24, maxWidth: 1100, margin: "0 auto" }}>
      <h1>Jirascope</h1>
      <form onSubmit={run} style={{ display: "grid", gap: 10, marginBottom: 20 }}>
        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          <label>
            Input:&nbsp;
            <select value={mode} onChange={(e) => setMode(e.target.value as Mode)}>
              <option value="single">Single key</option>
              <option value="list">List of keys</option>
              <option value="jql">JQL</option>
            </select>
          </label>
          <label>From <input type="date" value={start} onChange={(e) => setStart(e.target.value)} /></label>
          <label>To <input type="date" value={end} onChange={(e) => setEnd(e.target.value)} /></label>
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

      {error && <div style={{ color: "#de350b", marginBottom: 12 }}>Error: {error}</div>}
      {result?.truncated && (
        <div style={{ color: "#974f0c", marginBottom: 12 }}>
          Showing {result.tickets.length} of {result.total}+ tickets (truncated — narrow your JQL).
        </div>
      )}

      {result && result.tickets.length > 0 && (
        <SwimlaneGrid tickets={result.tickets} range={range} onSelect={setSelected} />
      )}
      {result && result.tickets.length === 0 && !error && (
        <div style={{ color: "#6b778c" }}>No tickets matched.</div>
      )}
      {selectedVm && <TicketDetail vm={selectedVm} range={range} />}
    </main>
  );
}
