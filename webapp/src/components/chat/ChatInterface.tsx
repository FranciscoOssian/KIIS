"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { useState, useEffect, useMemo, useRef } from "react";
import MessageBubble from "./MessageBubble";
import { useChatContext } from "@/contexts/ChatContext";
import { useConfigContext } from "@/contexts/ConfigContext";

type DbMessage = {
  id: string;
  chat_id: string;
  role: "user" | "assistant" | "system" | "tool";
  content: string | null;
  timestamp: string;
};

function toUIMessage(msg: DbMessage) {
  const role = msg.role === "tool" ? "system" : msg.role;
  return {
    id: msg.id,
    role: role as "user" | "assistant" | "system",
    content: msg.content || "",
    parts: msg.content
      ? [{ type: "text" as const, text: msg.content }]
      : [],
    createdAt: new Date(msg.timestamp),
  };
}

function ModelSelector() {
  const { providers, selected, setSelected, loading } = useConfigContext();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const ref = useRef<HTMLDivElement>(null);

  const eligible = providers
    .filter((p) => p.supported && p.hasApiKey)
    .map((p) => {
      const favs = p.favoriteModels ?? [];
      const models = p.showOnlyFavoriteModels && favs.length > 0
        ? p.models.filter((m) => favs.includes(m))
        : p.models;
      return { ...p, models };
    })
    .filter((p) => p.models.length > 0);
  const totalModels = eligible.reduce((sum, p) => sum + p.models.length, 0);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    if (open) document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  if (loading || eligible.length === 0) return null;

  if (totalModels <= 1) {
    if (totalModels === 1) {
      const p = eligible[0];
      const m = p.models[0];
      return (
        <span className="text-xs text-neutral-500 dark:text-neutral-400 px-2 py-1 border rounded-xl bg-white dark:bg-neutral-800 shrink-0">
          {m}
        </span>
      );
    }
    return null;
  }

  const filtered = search.trim()
    ? eligible
        .map((p) => ({
          ...p,
          models: p.models.filter((m) =>
            m.toLowerCase().includes(search.toLowerCase())
          ),
        }))
        .filter((p) => p.models.length > 0)
    : eligible;

  const currentLabel = selected.model || "Select model";

  return (
    <div ref={ref} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-1 border rounded-xl px-2 py-2 text-xs outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-neutral-800 max-w-[200px]"
      >
        <span className="truncate">{currentLabel}</span>
        <span className="text-neutral-400 text-[10px]">{open ? "▲" : "▼"}</span>
      </button>

      {open && (
        <div className="absolute bottom-full left-0 mb-1 w-72 max-h-72 overflow-y-auto border rounded-xl shadow-lg bg-white dark:bg-neutral-900 z-50">
          <div className="sticky top-0 bg-white dark:bg-neutral-900 p-2 border-b">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full border rounded-lg px-2 py-1 text-xs outline-none focus:ring-1 focus:ring-blue-500 bg-white dark:bg-neutral-800"
              placeholder="Search models..."
              autoFocus
            />
          </div>

          <div className="p-1">
            {filtered.length === 0 && (
              <p className="text-xs text-neutral-400 px-2 py-3 text-center">
                No models found
              </p>
            )}

            {filtered.map((p) => {
              const isCollapsed = collapsed.has(p.id);
              return (
                <div key={p.id}>
                  <button
                    type="button"
                    onClick={() =>
                      setCollapsed((prev) => {
                        const next = new Set(prev);
                        if (next.has(p.id)) next.delete(p.id);
                        else next.add(p.id);
                        return next;
                      })
                    }
                    className="w-full flex items-center gap-1 px-2 py-1.5 text-[11px] font-semibold text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-300"
                  >
                    <span className="text-[9px]">{isCollapsed ? "▶" : "▼"}</span>
                    <span className="truncate">{p.label}</span>
                    {p.isNative && (
                      <span className="text-[9px] text-blue-500 ml-auto">SDK</span>
                    )}
                    {!p.isNative && p.compatibility && (
                      <span className="text-[9px] text-neutral-400 ml-auto">
                        {p.compatibility}
                      </span>
                    )}
                  </button>

                  {!isCollapsed &&
                    p.models.map((m) => {
                      const isActive =
                        selected.provider === p.id && selected.model === m;
                      return (
                        <button
                          key={`${p.id}-${m}`}
                          type="button"
                          onClick={() => {
                            setSelected(p.id, m);
                            setOpen(false);
                            setSearch("");
                          }}
                          className={`w-full text-left pl-7 pr-2 py-1 text-xs rounded transition-colors ${
                            isActive
                              ? "bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300"
                              : "hover:bg-neutral-50 dark:hover:bg-neutral-800"
                          }`}
                        >
                          <span className="font-mono truncate block">{m}</span>
                        </button>
                      );
                    })}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export default function ChatInterface({ chatId }: { chatId: string }) {
  const [input, setInput] = useState("");
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const { refreshChats } = useChatContext();
  const { selected } = useConfigContext();

  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: "/api/chat",
        body: {
          chat_id: chatId,
          provider: selected.provider,
          model: selected.model,
        },
      }),
    [chatId, selected]
  );

  const { messages, setMessages, sendMessage, status } = useChat({
    transport,
    id: chatId,
  });

  useEffect(() => {
    let cancelled = false;

    fetch(`/api/messages?chatId=${chatId}`)
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return;
        const msgs = (data.messages as DbMessage[]).map(toUIMessage);
        setMessages(msgs);
        setHistoryLoaded(true);
      })
      .catch(() => {
        if (!cancelled) setHistoryLoaded(true);
      });

    return () => {
      cancelled = true;
    };
  }, [chatId, setMessages]);

  useEffect(() => {
    if (historyLoaded) {
      refreshChats();
    }
  }, [chatId, historyLoaded, refreshChats]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (input.trim() && status === "ready") {
      sendMessage({ text: input });
      setInput("");
    }
  };

  return (
    <div className="flex-1 flex flex-col min-h-0">
      <div className="flex-1 overflow-y-auto min-h-0 p-4 space-y-1">
        {!historyLoaded && (
          <div className="flex items-center justify-center text-neutral-400 text-sm py-8">
            Loading messages...
          </div>
        )}

        {messages.map((message) => (
          <MessageBubble key={message.id} message={message} />
        ))}

        {status === "streaming" && (
          <div className="flex items-center gap-2 text-xs text-neutral-400 pl-2">
            <span className="animate-pulse">●</span>
            Thinking...
          </div>
        )}
      </div>

      <form
        onSubmit={handleSubmit}
        className="border-t p-4 flex gap-2 items-center"
      >
        <ModelSelector />

        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={status !== "ready"}
          className="flex-1 border rounded-xl px-4 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50"
          placeholder={
            status === "streaming"
              ? "Waiting for response..."
              : "Ask something..."
          }
        />
        <button
          type="submit"
          disabled={!input.trim() || status !== "ready" || !selected.model}
          className="bg-blue-500 text-white rounded-xl px-4 py-2 text-sm font-medium hover:bg-blue-600 disabled:opacity-50 transition-colors"
        >
          Send
        </button>
      </form>
    </div>
  );
}
