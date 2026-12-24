"use client";

import { useState } from "react";
import type { Citation } from "@/components/molecules";

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  citations?: Citation[];
  error?: string;
}

type StreamEvent =
  | { type: "text"; text: string }
  | { type: "citation"; page: number; quote: string }
  | { type: "error"; message: string }
  | { type: "done" };

/** Reads newline-delimited JSON events from a fetch response. */
async function* readEvents(body: ReadableStream<Uint8Array>): AsyncGenerator<StreamEvent> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) return;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) if (line) yield JSON.parse(line);
  }
}

/** Chat state for "ask the document": streams the answer and collects page citations. */
export function useAskStream(endpoint: string) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [busy, setBusy] = useState(false);

  const updateLast = (fn: (m: ChatMessage) => ChatMessage) => setMessages((all) => [...all.slice(0, -1), fn(all[all.length - 1])]);

  async function ask(question: string) {
    if (!question.trim() || busy) return;
    const history = messages.filter((m) => !m.error).map(({ role, content }) => ({ role, content }));
    setMessages((m) => [...m, { role: "user", content: question }, { role: "assistant", content: "", citations: [] }]);
    setBusy(true);
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question, history }),
      });
      if (!res.ok || !res.body) throw new Error((await res.json().catch(() => ({}))).error ?? "Request failed");
      for await (const event of readEvents(res.body)) {
        if (event.type === "text") updateLast((m) => ({ ...m, content: m.content + event.text }));
        if (event.type === "error") updateLast((m) => ({ ...m, error: event.message }));
        if (event.type === "citation") {
          const c = { page: event.page, quote: event.quote };
          updateLast((m) => (m.citations?.some((x) => x.quote === c.quote) ? m : { ...m, citations: [...(m.citations ?? []), c] }));
        }
      }
    } catch (e) {
      updateLast((m) => ({ ...m, error: (e as Error).message }));
    } finally {
      setBusy(false);
    }
  }

  return { messages, busy, ask };
}
