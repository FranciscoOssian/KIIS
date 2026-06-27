"use client";

import { useState, useEffect, useRef } from "react";
import processMd from "@/lib/remark/processMd";
import type { UIMessage } from "ai";

function MarkdownContent({ content }: { content: string }) {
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

function ToolCallCard({
  toolName,
  args,
}: {
  toolName: string;
  args: object;
}) {
  const icon =
    toolName === "webSearch" ? "🔍" : toolName === "reweb" ? "📄" : "🔧";
  const queryArgs = args as Record<string, unknown>;
  const summary =
    toolName === "webSearch"
      ? `Searching: ${queryArgs.query || queryArgs.q || "(no query)"}`
      : toolName === "reweb"
        ? `Fetching: ${queryArgs.url || "(no URL)"}`
        : `${toolName}(${JSON.stringify(args).slice(0, 80)})`;

  return (
    <div className="flex items-center gap-2 text-xs text-neutral-500 bg-neutral-100 dark:bg-neutral-800 rounded px-2 py-1 my-1">
      <span>{icon}</span>
      <span className="truncate">{summary}</span>
    </div>
  );
}

function renderPart(part: UIMessage["parts"][number], isUser: boolean, i: number) {
  if (part.type === "text") {
    return isUser ? (
      <p key={i} className="whitespace-pre-wrap text-sm">
        {part.text}
      </p>
    ) : (
      <MarkdownContent key={i} content={part.text} />
    );
  }

  if (part.type === "reasoning") {
    return (
      <div key={i} className="text-xs text-neutral-400 italic my-1">
        {part.text}
      </div>
    );
  }

  if (part.type === "step-start") {
    return (
      <div
        key={i}
        className="h-px bg-neutral-200 dark:bg-neutral-700 my-2"
      />
    );
  }

  const maybeTool = part as Record<string, unknown>;
  if (
    typeof maybeTool.toolName === "string" ||
    maybeTool.type === "dynamic-tool" ||
    (typeof maybeTool.type === "string" && maybeTool.type.startsWith("tool-"))
  ) {
    const toolName =
      typeof maybeTool.toolName === "string"
        ? maybeTool.toolName
        : typeof maybeTool.type === "string" && maybeTool.type.startsWith("tool-")
          ? maybeTool.type.slice(5)
          : "unknown";
    return (
      <ToolCallCard
        key={maybeTool.toolCallId as string}
        toolName={toolName}
        args={(maybeTool.args || maybeTool.input || {}) as object}
      />
    );
  }

  return null;
}

export default function MessageBubble({ message }: { message: UIMessage }) {
  const isUser = message.role === "user";

  return (
    <div className={`mb-4 flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[80%] rounded-2xl px-4 py-2 ${
          isUser
            ? "bg-blue-500 text-white rounded-br-md"
            : "bg-neutral-100 dark:bg-neutral-800 rounded-bl-md"
        }`}
      >
        {message.parts.map((part, i) => renderPart(part, isUser, i))}
      </div>
    </div>
  );
}
