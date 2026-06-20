"use client";

import { useState, useEffect } from "react";
import processMd from "@/lib/remark/processMd";

type Message = {
  role: "user" | "assistant";
  content: string;
};

function MessageContent({ content }: { content: string }) {
  const [html, setHtml] = useState("");

  useEffect(() => {
    processMd(content).then(setHtml);
  }, [content]);

  return <div dangerouslySetInnerHTML={{ __html: html }} />;
}

export default function Page() {
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);

  async function sendMessage() {
    if (!input.trim()) return;

    const userMessage: Message = {
      role: "user",
      content: input,
    };

    const updatedMessages = [...messages, userMessage];

    setMessages(updatedMessages);
    setInput("");
    setLoading(true);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: updatedMessages }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error ?? "Unknown error");
      }

      setMessages([
        ...updatedMessages,
        { role: "assistant", content: data.content },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: "Error." },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="max-w-3xl mx-auto p-4">
      <h1 className="text-2xl font-bold mb-4">DeepSeek + Tool Calling Demo</h1>

      <div className="border rounded p-4 h-[500px] overflow-y-auto mb-4">
        {messages.map((message, index) => (
          <div
            key={index}
            className={`mb-3 ${
              message.role === "user" ? "text-blue-600" : "text-green-600"
            }`}
          >
            <strong>{message.role}:</strong>
            <MessageContent content={message.content} />
          </div>
        ))}
      </div>

      <div className="flex gap-2">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          className="border rounded px-3 py-2 flex-1"
          placeholder="Ask something..."
        />

        <button
          onClick={sendMessage}
          disabled={loading}
          className="border rounded px-4 py-2"
        >
          {loading ? "..." : "Send"}
        </button>
      </div>
    </main>
  );
}
