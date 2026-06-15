"use client";

import { useState } from "react";
import type { SavedQuery } from "@/lib/saved-queries";

interface Props {
  queries: SavedQuery[];
  collapsed: boolean;
  onToggle: () => void;
  onLoad: (q: SavedQuery) => void;
  onDelete: (id: string) => void;
  onSave: (title: string) => void;
  defaultTitle: string;
}

export function QuerySidebar({ queries, collapsed, onToggle, onLoad, onDelete, onSave, defaultTitle }: Props) {
  const [draft, setDraft] = useState("");

  if (collapsed) {
    return (
      <div style={{ flex: "0 0 auto", borderRight: "1px solid #ddd", padding: 8 }}>
        <button aria-label="Expand saved queries" title="Saved queries" onClick={onToggle} style={{ cursor: "pointer" }}>
          »
        </button>
      </div>
    );
  }

  function save() {
    onSave(draft.trim() || defaultTitle);
    setDraft("");
  }

  return (
    <aside style={{ flex: "0 0 260px", borderRight: "1px solid #ddd", padding: 12, boxSizing: "border-box" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
        <strong>Saved queries</strong>
        <button aria-label="Collapse saved queries" onClick={onToggle} style={{ cursor: "pointer" }}>
          «
        </button>
      </div>

      <div style={{ display: "flex", gap: 6, marginBottom: 12 }}>
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={defaultTitle}
          aria-label="Saved query title"
          style={{ flex: 1, minWidth: 0 }}
        />
        <button onClick={save} style={{ cursor: "pointer" }}>Save</button>
      </div>

      {queries.length === 0 ? (
        <div style={{ color: "#6b778c", fontSize: 13 }}>No saved queries</div>
      ) : (
        <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
          {queries.map((q) => (
            <li key={q.id} style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4 }}>
              <button
                onClick={() => onLoad(q)}
                title={q.title}
                style={{ flex: 1, minWidth: 0, textAlign: "left", cursor: "pointer", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
              >
                {q.title}
              </button>
              <button aria-label={`Delete ${q.title}`} onClick={() => onDelete(q.id)} style={{ cursor: "pointer", color: "#de350b" }}>
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}
    </aside>
  );
}
