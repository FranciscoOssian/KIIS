"use client";

import { useState } from "react";
import OpenAI from "openai";

type Message = {
  role: "user" | "assistant";
  content: string;
};

const client = new OpenAI({
  apiKey: process.env.NEXT_PUBLIC_DEEPSEEK_API_KEY,
  baseURL: "https://api.deepseek.com",
  dangerouslyAllowBrowser: true,
});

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

    console.log(updatedMessages);

    setMessages(updatedMessages);
    setInput("");
    setLoading(true);

    try {
      const firstResponse = await client.chat.completions.create({
        model: "deepseek-v4-flash",
        messages: updatedMessages,
        tools: [
          {
            type: "function",
            function: {
              name: "reweb",
              description:
                "Fetch a url and return markdown content.",
              parameters: {
                type: "object",
                properties: {
                  url: {
                    type: "string",
                    description: "URL to fetch",
                  },
                  target_language: {
                    type: "string",
                    description: "Language desired for the returned markdown",
                  },
                },
                required: ["url"],
              },
            },
          },
        ],
      });

      const assistantMessage = firstResponse.choices[0].message;

      // -----------------------------
      // TOOL CALL
      // -----------------------------
      if (assistantMessage.tool_calls?.length) {
        const toolCall = assistantMessage.tool_calls[0];
        console.log('foi indentificado chamada de tool para', toolCall)

        if (!toolCall) return;

        // IMPORTANT: type narrowing
        if (toolCall.type !== "function") return;

        if (toolCall.function.name === "reweb") {
          const args = JSON.parse(toolCall.function.arguments);

          console.log('temos os argos', args);

          const rewebResponse = await fetch("/api/ingest", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              url: args.url,
              target_language: args.target_language ?? "en",
            }),
          });

          console.log(rewebResponse)

          const rewebData = await rewebResponse.text();

          const secondResponse = await client.chat.completions.create({
            model: "deepseek-chat",
            messages: [
              ...updatedMessages,

              {
                role: "assistant",
                content: null,
                tool_calls: assistantMessage.tool_calls,
              },

              {
                role: "tool",
                tool_call_id: toolCall.id,
                content: rewebData,
              },
            ],
          });

          const finalText =
            secondResponse.choices[0].message.content ?? "No response";

          setMessages([
            ...updatedMessages,
            {
              role: "assistant",
              content: finalText,
            },
          ]);
        }
      } else {
        // -----------------------------
        // NORMAL RESPONSE
        // -----------------------------

        setMessages([
          ...updatedMessages,
          {
            role: "assistant",
            content: assistantMessage.content ?? "No response",
          },
        ]);
      }
    } catch (error) {
      console.error(error);

      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: "Error.",
        },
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
            <strong>{message.role}:</strong> {message.content}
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
