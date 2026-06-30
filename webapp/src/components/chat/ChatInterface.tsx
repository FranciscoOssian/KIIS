"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import type { UIDataTypes, UIMessage, UITools } from "ai";
import { useState, useEffect, useMemo, Fragment } from "react";
import {
  Conversation,
  ConversationContent,
  ConversationEmptyState,
  ConversationScrollButton,
  ConversationDownload,
} from "@/components/ai-elements/conversation";
import {
  Message,
  MessageContent,
  MessageActions,
  MessageAction,
  MessageResponse,
} from "@/components/ai-elements/message";
import {
  Reasoning,
  ReasoningContent,
  ReasoningTrigger,
} from "@/components/ai-elements/reasoning";
import {
  Tool,
  ToolContent,
  ToolHeader,
  ToolInput,
  ToolOutput,
} from "@/components/ai-elements/tool";
import {
  PromptInput,
  type PromptInputMessage,
  PromptInputTextarea,
  PromptInputSubmit,
  PromptInputFooter,
  PromptInputTools,
  PromptInputButton,
} from "@/components/ai-elements/prompt-input";
import { Suggestions, Suggestion } from "@/components/ai-elements/suggestion";
import {
  ModelSelector,
  ModelSelectorTrigger,
  ModelSelectorContent,
  ModelSelectorInput,
  ModelSelectorList,
  ModelSelectorEmpty,
  ModelSelectorGroup,
  ModelSelectorItem,
  ModelSelectorLogo,
  ModelSelectorName,
  ModelSelectorSeparator,
} from "@/components/ai-elements/model-selector";
import {
  Context,
  ContextTrigger,
  ContextContent,
  ContextContentHeader
} from "@/components/ai-elements/context";
import { Shimmer } from "@/components/ai-elements/shimmer";
import { useChatContext } from "@/contexts/ChatContext";
import { useConfigContext } from "@/contexts/ConfigContext";
import {
  CopyIcon,
  RefreshCcwIcon,
  MessageSquare,
  ChevronsUpDownIcon,
} from "lucide-react";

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
    parts: msg.content ? [{ type: "text" as const, text: msg.content }] : [],
    createdAt: new Date(msg.timestamp),
  };
}

const SUGGESTIONS = [
  "What companies are in my portfolio?",
  "Search for recent news about NVDA",
  "Summarize my investment thesis on Apple",
];

function MessageParts({
  message,
  isLastMessage,
  isStreaming,
  onRetry,
}: {
  message: UIMessage;
  isLastMessage: boolean;
  isStreaming: boolean;
  onRetry: () => void;
}) {
  const reasoningParts = message.parts.filter(
    (part) => part.type === "reasoning",
  );
  const reasoningText = reasoningParts
    .map((part) => {
      if (part.type === "reasoning") return part.text;
      return "";
    })
    .join("\n\n");
  const hasReasoning = reasoningParts.length > 0;

  const lastPart = message.parts.at(-1);
  const isReasoningStreaming =
    isLastMessage && isStreaming && lastPart?.type === "reasoning";

  return (
    <>
      {hasReasoning && (
        <Reasoning className="w-full" isStreaming={isReasoningStreaming}>
          <ReasoningTrigger />
          <ReasoningContent>{reasoningText}</ReasoningContent>
        </Reasoning>
      )}

      {message.parts.map((part, i) => {
        if (part.type === "text") {
          return (
            <Fragment key={`${message.id}-text-${i}`}>
              <MessageResponse>{part.text}</MessageResponse>
              {message.role === "assistant" && isLastMessage && (
                <MessageActions>
                  <MessageAction onClick={onRetry} label="Retry">
                    <RefreshCcwIcon className="size-3" />
                  </MessageAction>
                  <MessageAction
                    onClick={() => navigator.clipboard.writeText(part.text)}
                    label="Copy"
                  >
                    <CopyIcon className="size-3" />
                  </MessageAction>
                </MessageActions>
              )}
            </Fragment>
          );
        }

        if (typeof part.type === "string" && part.type.startsWith("tool-")) {
          const toolPart = part as Record<string, unknown>;
          const toolName = (toolPart.toolName as string) || part.type.slice(5);
          const toolState = toolPart.state as
            | "input-streaming"
            | "input-available"
            | "output-available"
            | "output-error"
            | "output-denied"
            | "approval-requested"
            | "approval-responded"
            | undefined;

          if (!toolState) return null;

          return (
            <Tool
              key={`${message.id}-tool-${i}`}
              defaultOpen={
                toolState === "input-available" ||
                toolState === "output-available"
              }
            >
              <ToolHeader
                type={part.type as "tool-unknown"}
                state={toolState}
              />
              <ToolContent>
                <ToolInput input={toolPart.input as Record<string, unknown>} />
                <ToolOutput
                  output={toolPart.output as React.ReactNode}
                  errorText={toolPart.errorText as string | undefined}
                />
              </ToolContent>
            </Tool>
          );
        }

        if (part.type === "step-start") {
          return (
            <div
              key={`${message.id}-step-${i}`}
              className="h-px bg-border my-2"
            />
          );
        }

        return null;
      })}
    </>
  );
}

type MessageMetadata = {
  usage?: {
    inputTokens: number;
    outputTokens: number;
    totalTokens: number;
  };
};

export default function ChatInterface({ chatId }: { chatId: string }) {
  const [input, setInput] = useState("");
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const { refreshChats } = useChatContext();
  const { providers, selected, setSelected, loading } = useConfigContext();
  const [isModelSectionVisible, setModelSectionVisibility] = useState(false);
  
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
    [chatId, selected],
  );

  const { messages, setMessages, sendMessage, status, regenerate } = useChat<
    UIMessage<MessageMetadata, UIDataTypes, UITools>
  >({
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

  const handleSubmit = (message: PromptInputMessage) => {
    if (message.text.trim() && status === "ready") {
      sendMessage({ text: message.text });
      setInput("");
    }
  };

  const handleSuggestionClick = (suggestion: string) => {
    if (status === "ready") {
      sendMessage({ text: suggestion });
    }
  };

  const isStreaming = status === "streaming";

  const eligible = providers
    .filter((p) => p.supported && p.hasApiKey)
    .map((p) => {
      const favs = p.favoriteModels ?? [];
      const models =
        p.showOnlyFavoriteModels && favs.length > 0
          ? p.models.filter((m) => favs.includes(m))
          : p.models;
      return { ...p, models };
    })
    .filter((p) => p.models.length > 0);

  return (
    <div className="flex-1 flex flex-col min-h-0">
      <Conversation>
        <ConversationContent>
          {!historyLoaded ? (
            <div className="flex items-center justify-center text-muted-foreground text-sm py-8">
              Loading messages...
            </div>
          ) : messages.length === 0 ? (
            <ConversationEmptyState
              icon={<MessageSquare className="size-12" />}
              title="Start a conversation"
              description="Ask a question or pick a suggestion below"
            />
          ) : (
            messages.map((message, messageIndex) => (
              <Message from={message.role} key={message.id}>
                <MessageContent>
                  <MessageParts
                    message={message}
                    isLastMessage={messageIndex === messages.length - 1}
                    isStreaming={isStreaming}
                    onRetry={() => regenerate()}
                  />
                </MessageContent>
              </Message>
            ))
          )}
        </ConversationContent>
        {messages.length > 0 && <ConversationDownload messages={messages} />}
        <ConversationScrollButton />
      </Conversation>

      {messages.length === 0 && historyLoaded && (
        <div className="px-4 pb-2">
          <Suggestions>
            {SUGGESTIONS.map((suggestion) => (
              <Suggestion
                key={suggestion}
                onClick={handleSuggestionClick}
                suggestion={suggestion}
              />
            ))}
          </Suggestions>
        </div>
      )}

      {isStreaming && (
        <div className="flex items-center gap-2 text-xs text-muted-foreground pl-4 pb-2">
          <Shimmer duration={1.5}>Thinking...</Shimmer>
        </div>
      )}

      <div className="p-4">
        <PromptInput onSubmit={handleSubmit}>
          <PromptInputTextarea
            value={input}
            placeholder={
              isStreaming
                ? "Waiting for response..."
                : "Ask something about your investments..."
            }
            onChange={(e) => setInput(e.currentTarget.value)}
            disabled={status !== "ready"}
          />
          <PromptInputFooter>
            <PromptInputTools>
              {!loading && eligible.length >= 1 && (
                <ModelSelector onOpenChange={e => setModelSectionVisibility(e)} open={isModelSectionVisible}>
                  <ModelSelectorTrigger asChild>
                    <PromptInputButton type="button" size="sm">
                      <ModelSelectorLogo provider={selected.provider} />
                      <ModelSelectorName>{selected.model}</ModelSelectorName>
                      <ChevronsUpDownIcon className="size-3 text-muted-foreground" />
                    </PromptInputButton>
                  </ModelSelectorTrigger>
                  <ModelSelectorContent title="Select a model">
                    <ModelSelectorInput placeholder="Search models..." />
                    <ModelSelectorList>
                      <ModelSelectorEmpty>No models found.</ModelSelectorEmpty>
                      {eligible.map((p, idx) => (
                        <Fragment key={p.id}>
                          {idx > 0 && <ModelSelectorSeparator />}
                          <ModelSelectorGroup heading={p.label}>
                            {p.models.map((m) => (
                              <ModelSelectorItem
                                key={`${p.id}-${m}`}
                                value={`${p.id}::${m}`}
                                onSelect={(val) => {
                                  const [provider, model] = val.split("::");
                                  setSelected(provider, model);
                                  setModelSectionVisibility(!!!isModelSectionVisible);
                                }}
                              >
                                <ModelSelectorLogo provider={p.id} />
                                <ModelSelectorName>{m}</ModelSelectorName>
                              </ModelSelectorItem>
                            ))}
                          </ModelSelectorGroup>
                        </Fragment>
                      ))}
                    </ModelSelectorList>
                  </ModelSelectorContent>
                </ModelSelector>
              )}
              {
                providers.find(p => p.id === selected.provider)?.modelMetadata?.[selected.model]?.contextWindow && messages.at(-1)?.metadata?.usage?.totalTokens && (
                  <Context
                    usedTokens={messages.at(-1)?.metadata?.usage?.totalTokens ?? 0}
                    maxTokens={providers.find(p => p.id === selected.provider)?.modelMetadata?.[selected.model]?.contextWindow ?? 256000}
                    modelId={selected.model}
                  >
                    <ContextTrigger size="icon" variant="ghost" />
                    <ContextContent>
                      <ContextContentHeader />
                    </ContextContent>
                  </Context>
                )
              }

            </PromptInputTools>
            <PromptInputSubmit
              status={
                isStreaming
                  ? "streaming"
                  : status === "error"
                    ? "error"
                    : "ready"
              }
              disabled={!input.trim() && status === "ready"}
              onStop={() => regenerate()}
            />
          </PromptInputFooter>
        </PromptInput>
      </div>
    </div>
  );
}
