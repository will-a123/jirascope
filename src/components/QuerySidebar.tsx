"use client";

import { useState } from "react";
import { move, type SavedQuery } from "@/lib/saved-queries";

interface Props {
  queries: SavedQuery[];
  collapsed: boolean;
  onToggle: () => void;
  onLoad: (q: SavedQuery) => void;
  onDelete: (id: string) => void;
  onRename: (id: string, title: string) => void;
  onReorder: (queries: SavedQuery[]) => void;
  onSave: (title: string) => void;
  defaultTitle: string;
}

export function QuerySidebar({
  queries,
  collapsed,
  onToggle,
  onLoad,
  onDelete,
  onRename,
  onReorder,
  onSave,
  defaultTitle,
}: Props) {
  const [draft, setDraft] = useState("");
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");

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

  function startRename(q: SavedQuery) {
    setEditingId(q.id);
    setEditDraft(q.title);
  }

  function commitRename(q: SavedQuery) {
    onRename(q.id, editDraft.trim() || q.title);
    setEditingId(null);
  }

  function drop(targetIndex: number) {
    if (dragIndex !== null && dragIndex !== targetIndex) {
      onReorder(move(queries, dragIndex, targetIndex));
    }
    setDragIndex(null);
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
          {queries.map((q, i) => (
            <li
              key={q.id}
              draggable={editingId !== q.id}
              onDragStart={() => setDragIndex(i)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => drop(i)}
              data-testid={`query-${q.id}`}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 4,
                marginBottom: 4,
                padding: "2px 0",
                opacity: dragIndex === i ? 0.5 : 1,
              }}
            >
              {editingId === q.id ? (
                <>
                  <input
                    value={editDraft}
                    autoFocus
                    aria-label={`Rename ${q.title}`}
                    onChange={(e) => setEditDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") commitRename(q);
                      if (e.key === "Escape") setEditingId(null);
                    }}
                    onBlur={() => commitRename(q)}
                    style={{ flex: 1, minWidth: 0 }}
                  />
                </>
              ) : (
                <>
                  <span aria-hidden style={{ cursor: "grab", color: "#97a0af" }}>⠿</span>
                  <button
                    onClick={() => onLoad(q)}
                    title={q.title}
                    style={{ flex: 1, minWidth: 0, textAlign: "left", cursor: "pointer", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
                  >
                    {q.title}
                  </button>
                  <button aria-label={`Rename ${q.title}`} onClick={() => startRename(q)} style={{ cursor: "pointer" }}>
                    ✎
                  </button>
                  <button aria-label={`Delete ${q.title}`} onClick={() => onDelete(q.id)} style={{ cursor: "pointer", color: "#de350b" }}>
                    ✕
                  </button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </aside>
  );
}
