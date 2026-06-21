"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface Msg {
  role: "user" | "assistant";
  content: string;
}

interface Props {
  onApply: (jql: string) => void;
  onClose: () => void;
}

export function JqlChat({ onApply, onClose }: Props) {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send() {
    const text = input.trim();
    if (!text || loading) return;
    const next: Msg[] = [...messages, { role: "user", content: text }];
    setMessages(next);
    setInput("");
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/jql-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next }),
      });
      const data = (await res.json()) as { reply?: string; jql?: string | null; error?: string };
      if (!res.ok) {
        setError(data.error ?? `Request failed (${res.status})`);
      } else {
        const reply = data.reply || (data.jql ? `Set JQL: ${data.jql}` : "");
        setMessages((m) => [...m, { role: "assistant", content: reply }]);
        if (data.jql) onApply(data.jql);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Request failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mt-2 rounded-md border bg-muted/30 p-2">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-xs font-semibold">JQL assistant</span>
        <Button variant="ghost" size="icon-xs" aria-label="Close JQL assistant" onClick={onClose}>✕</Button>
      </div>

      <div className="mb-2 flex max-h-48 flex-col gap-2 overflow-y-auto text-sm">
        {messages.length === 0 && (
          <p className="text-xs text-muted-foreground">
            Describe the tickets you want (e.g. “open XMA tickets updated in the last 2 weeks, not Done or Closed”). I’ll build the JQL.
          </p>
        )}
        {messages.map((m, i) => (
          <div
            key={i}
            className={
              m.role === "user"
                ? "max-w-[85%] self-end rounded-md bg-primary px-2 py-1 text-primary-foreground"
                : "max-w-[85%] self-start rounded-md border bg-background px-2 py-1"
            }
          >
            {m.content}
          </div>
        ))}
        {loading && <div className="self-start text-xs text-muted-foreground">Thinking…</div>}
      </div>

      {error && <div className="mb-2 text-xs text-destructive">{error}</div>}

      <div className="flex gap-2">
        <Input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              send();
            }
          }}
          placeholder="Ask for a JQL query…"
          aria-label="JQL chat message"
          className="h-8 flex-1"
        />
        <Button size="sm" type="button" onClick={send} disabled={loading}>Send</Button>
      </div>
    </div>
  );
}
