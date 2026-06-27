"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { useState, useEffect } from "react";
import MessageBubble from "./MessageBubble";
import { useChatContext } from "@/contexts/ChatContext";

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

export default function ChatInterface({ chatId }: { chatId: string }) {
  const [input, setInput] = useState("");
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const { refreshChats } = useChatContext();

  const { messages, setMessages, sendMessage, status } = useChat({
    transport: new DefaultChatTransport({
      api: "/api/chat",
      body: { chat_id: chatId },
    }),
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

      <form onSubmit={handleSubmit} className="border-t p-4 flex gap-2">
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
          disabled={!input.trim() || status !== "ready"}
          className="bg-blue-500 text-white rounded-xl px-4 py-2 text-sm font-medium hover:bg-blue-600 disabled:opacity-50 transition-colors"
        >
          Send
        </button>
      </form>
    </div>
  );
}
