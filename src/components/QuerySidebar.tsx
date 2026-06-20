"use client";

import { useState } from "react";
import { move, type SavedQuery } from "@/lib/saved-queries";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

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
  onOpenSettings?: () => void;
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
  onOpenSettings,
}: Props) {
  const [draft, setDraft] = useState("");
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");

  if (collapsed) {
    return (
      <div className="flex shrink-0 flex-col gap-1 border-r bg-sidebar p-2">
        <Button variant="ghost" size="icon" aria-label="Expand saved queries" title="Saved queries" onClick={onToggle}>
          »
        </Button>
        {onOpenSettings && (
          <Button variant="ghost" size="icon" aria-label="Open settings" title="Settings" onClick={onOpenSettings}>
            ⚙
          </Button>
        )}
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
    <aside className="max-h-screen w-64 shrink-0 overflow-y-auto border-r bg-sidebar p-3 text-sidebar-foreground">
      <div className="mb-3 flex items-center justify-between">
        <span className="text-sm font-semibold">Saved queries</span>
        <div className="flex items-center gap-1">
          {onOpenSettings && (
            <Button variant="ghost" size="icon" aria-label="Open settings" title="Settings" onClick={onOpenSettings}>
              ⚙
            </Button>
          )}
          <Button variant="ghost" size="icon" aria-label="Collapse saved queries" onClick={onToggle}>
            «
          </Button>
        </div>
      </div>

      <div className="mb-3 flex gap-2">
        <Input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={defaultTitle}
          aria-label="Saved query title"
          className="h-8 flex-1"
        />
        <Button size="sm" onClick={save}>Save</Button>
      </div>

      {queries.length === 0 ? (
        <div className="text-sm text-muted-foreground">No saved queries</div>
      ) : (
        <ul className="flex flex-col gap-1">
          {queries.map((q, i) => (
            <li
              key={q.id}
              draggable={editingId !== q.id}
              onDragStart={() => setDragIndex(i)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => drop(i)}
              data-testid={`query-${q.id}`}
              className={`flex items-center gap-1 rounded-md px-1 py-0.5 hover:bg-sidebar-accent ${dragIndex === i ? "opacity-50" : ""}`}
            >
              {editingId === q.id ? (
                <Input
                  value={editDraft}
                  autoFocus
                  aria-label={`Rename ${q.title}`}
                  onChange={(e) => setEditDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") commitRename(q);
                    if (e.key === "Escape") setEditingId(null);
                  }}
                  onBlur={() => commitRename(q)}
                  className="h-8 flex-1"
                />
              ) : (
                <>
                  <span aria-hidden className="cursor-grab text-muted-foreground select-none">⠿</span>
                  <button
                    onClick={() => onLoad(q)}
                    title={q.title}
                    className="min-w-0 flex-1 truncate rounded px-1 py-1 text-left text-sm hover:underline"
                  >
                    {q.title}
                  </button>
                  <Button variant="ghost" size="icon-xs" aria-label={`Rename ${q.title}`} onClick={() => startRename(q)}>
                    ✎
                  </Button>
                  <Button variant="ghost" size="icon-xs" className="text-destructive" aria-label={`Delete ${q.title}`} onClick={() => onDelete(q.id)}>
                    ✕
                  </Button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </aside>
  );
}
