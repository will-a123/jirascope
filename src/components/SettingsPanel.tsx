"use client";

import { useState } from "react";
import type { StatusColor } from "@/lib/settings-store";
import { ColorChip, COLOR_PALETTE } from "./ColorChip";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface Props {
  statuses: StatusColor[];
  onSetColor: (name: string, color: string) => void;
  onRename: (oldName: string, newName: string) => void;
  onAdd: (name: string, color: string) => void;
}

export function SettingsPanel({ statuses, onSetColor, onRename, onAdd }: Props) {
  const [draft, setDraft] = useState("");

  function add() {
    const name = draft.trim();
    if (!name) return;
    onAdd(name, COLOR_PALETTE[0]);
    setDraft("");
  }

  return (
    <div>
      <div className="mb-2 text-sm font-semibold">Status colors</div>

      <ul className="flex flex-col gap-1">
        {statuses.map((s) => (
          <li key={s.name} className="flex items-center gap-2">
            <ColorChip color={s.color} label={s.name} onChange={(c) => onSetColor(s.name, c)} />
            <Input
              defaultValue={s.name}
              aria-label={`Status name ${s.name}`}
              onBlur={(e) => {
                const v = e.target.value.trim();
                if (v && v !== s.name) onRename(s.name, v);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") (e.target as HTMLInputElement).blur();
              }}
              className="h-7 flex-1"
            />
          </li>
        ))}
        {statuses.length === 0 && <li className="text-xs text-muted-foreground">No statuses yet — run a query.</li>}
      </ul>

      <div className="mt-2 flex gap-2">
        <Input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") add();
          }}
          placeholder="Add status…"
          aria-label="New status name"
          className="h-7 flex-1"
        />
        <Button size="sm" onClick={add}>Add</Button>
      </div>
    </div>
  );
}
