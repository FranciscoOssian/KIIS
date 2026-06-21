"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { useState, useEffect, useRef } from "react";
import processMd from "@/lib/remark/processMd";

function MessageContent({ content }: { content: string }) {
  const [html, setHtml] = useState("");
  const contentRef = useRef<string | null>(null);

  useEffect(() => {
    if (contentRef.current !== content) {
      contentRef.current = content;
      processMd(content).then(setHtml);
    }
  }, [content]);

  return <div dangerouslySetInnerHTML={{ __html: html }} />;
}

export default function Page() {
  const { messages, sendMessage, status } = useChat({
    transport: new DefaultChatTransport({ api: "/api/chat" }),
  });
  const [input, setInput] = useState("");

  return (
    <main className="max-w-3xl mx-auto p-4">
      <h1 className="text-2xl font-bold mb-4">KIIS Chat</h1>

      <div className="border rounded p-4 h-125 overflow-y-auto mb-4">
        {messages.map((message) => (
          <div
            key={message.id}
            className={`mb-3 ${
              message.role === "user" ? "text-blue-600" : "text-green-600"
            }`}
          >
            <strong>{message.role}:</strong>
            {message.parts.map((part, i) =>
              part.type === "text" ? (
                <MessageContent key={i} content={part.text} />
              ) : null
            )}
          </div>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (input.trim()) {
            sendMessage({ text: input });
            setInput("");
          }
        }}
        className="flex gap-2"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={status !== "ready"}
          className="border rounded px-3 py-2 flex-1"
          placeholder="Ask something..."
        />
        <button
          type="submit"
          disabled={status !== "ready"}
          className="border rounded px-4 py-2"
        >
          Send
        </button>
      </form>
    </main>
  );
}
