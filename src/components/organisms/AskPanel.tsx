"use client";

import { useEffect, useRef, useState } from "react";
import { useAskStream, type ChatMessage } from "@/hooks/useAskStream";
import { Button, Spinner, TextInput } from "../atoms";
import { ChatBubble, CitationButton, SuggestionChips } from "../molecules";

const SUGGESTIONS = ["Can I cancel early?", "When do I have to pay?", "What happens if I'm late?", "Who owns the work?"];

/** Chat with the document. Answers stream in and cite the pages they come from. */
export function AskPanel({ endpoint, onJumpToPage }: { endpoint: string; onJumpToPage: (page: number) => void }) {
  const { messages, busy, ask } = useAskStream(endpoint);
  const [input, setInput] = useState("");
  const bottom = useRef<HTMLDivElement>(null);

  useEffect(() => bottom.current?.scrollIntoView({ block: "nearest" }), [messages]);

  function submit(question: string) {
    void ask(question);
    setInput("");
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex-1 space-y-4 overflow-y-auto pb-4">
        {messages.length === 0 && (
          <div className="space-y-3">
            <p className="text-sm text-slate-600">Ask anything about this document. Answers link to the page they come from.</p>
            <SuggestionChips items={SUGGESTIONS} onPick={submit} />
          </div>
        )}
        {messages.map((m, i) => (
          <Message key={i} message={m} onJumpToPage={onJumpToPage} />
        ))}
        <div ref={bottom} />
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit(input);
        }}
        className="flex gap-2 border-t border-slate-200 pt-3"
      >
        <TextInput value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask about this document…" maxLength={1000} className="flex-1" />
        <Button size="md" disabled={busy || !input.trim()}>
          Ask
        </Button>
      </form>
    </div>
  );
}

function Message({ message: m, onJumpToPage }: { message: ChatMessage; onJumpToPage: (page: number) => void }) {
  if (m.role === "user") return <ChatBubble from="user">{m.content}</ChatBubble>;
  const thinking = !m.content && !m.error;
  return (
    <div>
      <ChatBubble from="assistant">
        {thinking && (
          <span className="inline-flex items-center gap-2 text-slate-500">
            <Spinner className="h-3 w-3" /> Reading…
          </span>
        )}
        {m.content}
        {m.error && <span className="text-red-600">{m.error}</span>}
      </ChatBubble>
      {!!m.citations?.length && (
        <div className="mr-4 mt-2 space-y-1">
          {m.citations.map((c, j) => (
            <CitationButton key={j} citation={c} onJump={onJumpToPage} />
          ))}
        </div>
      )}
    </div>
  );
}
