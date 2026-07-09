import {
  convertToModelMessages,
  streamText,
  stepCountIs,
  generateText,
  UIMessage,
} from "ai";
import { getModel } from "@/shared/lib/llm";
import { rewebTool, searchTool } from "@/shared/lib/llm/tools";
import { createMessageRagTool } from "@/shared/lib/llm/tools/message-rag";
import { NextRequest } from "next/server";
import {
  buildHybridContext,
  createMessage,
  getChatById,
  updateChatTitle,
  updateChatTokenCount,
} from "@/modules/chats/application";
import { generateEmbedding } from "@/modules/embeddings/infrastructure";
import { createEmbedding } from "@/modules/embeddings/repository";
import { getOrCreateSummary } from "@/modules/summaries/application";
import {
  listMessagesByChat,
  getLastMessageByChatAndRole,
} from "@/modules/chats/repository";

const EMBEDDING_MODEL = "BAAI/bge-small-en-v1.5";

async function storeEmbedding(
  messageContent: string,
  chatId: string,
  role: string,
) {
  if (!messageContent) return;
  try {
    const embedding = await generateEmbedding(messageContent);

    const lastMessage = await getLastMessageByChatAndRole(chatId, role);
    if (!lastMessage) return;

    await createEmbedding({
      message_id: lastMessage.id,
      model: EMBEDDING_MODEL,
      embedding,
    });
  } catch (e) {
    console.error("Failed to store embedding,", e);
  }
}

export async function POST(req: NextRequest) {
  const { messages, chat_id, provider, model } = await req.json();

  const lastUserMessage = messages[messages.length - 1];
  const queryText =
    lastUserMessage?.parts?.find((p: { type: string }) => p.type === "text")
      ?.text || "";

  if (lastUserMessage?.role === "user" && chat_id) {
    await createMessage({
      chat_id,
      role: "user",
      content: queryText || null,
      metadata: { source: "chat" },
    });

    await storeEmbedding(queryText, chat_id, "user");
  }

  const hybridContext = await buildHybridContext(chat_id, queryText);

  console.log('[CHAT] hybridContext:', {
    isHybrid: hybridContext.isHybrid,
    totalMessages: hybridContext.totalMessages,
    recentMessageCount: hybridContext.recentMessageCount,
    messagesCount: hybridContext.messages.length,
  });

  const chat = chat_id ? await getChatById(chat_id) : null;
  const autoTitle = !chat?.title && !!chat_id;

  const uiMessages: Omit<UIMessage, "id">[] = hybridContext.messages
    .filter((m) => m.role !== "system")
    .map((message) => ({
      role: message.role as UIMessage["role"],
      parts: [
        {
          type: "text",
          text: message.content,
        },
      ],
    }));
    
  const systemPrompt = hybridContext.isHybrid
    ? `You are in a long conversation with ${hybridContext.totalMessages} total messages. You only have the most recent ${hybridContext.recentMessageCount} messages in your immediate context. Older messages can be retrieved using the messageRag tool. If you need information from earlier in the conversation that you don't see in your current context, use the messageRag tool to search for it. Do not claim you never discussed something - you may have discussed it in messages outside your current context window.`
    : hybridContext.summary || "";
    
  const tools: Record<string, any> = { 
    reweb: rewebTool, 
    webSearch: searchTool,
  };
  
  if (hybridContext.isHybrid) {
    tools.messageRag = createMessageRagTool(chat_id);
  }
    
  const result = streamText({
    model: await getModel(provider, model),
    system: systemPrompt,
    messages: await convertToModelMessages(uiMessages),
    tools,
    stopWhen: stepCountIs(160),
    onFinish: async (event) => {
      if (chat_id) {
        await createMessage({
          chat_id,
          role: "assistant",
          content: event.text,
          metadata: { finishReason: event.finishReason },
        });

        await storeEmbedding(event.text, chat_id, "assistant");

        if (autoTitle) {
          try {
            const { text: title } = await generateText({
              model: await getModel(provider, model),
              prompt: `Generate a concise title (max 6 words) for this conversation:\n\n${queryText}\n\nTitle:`,
            });

            await updateChatTitle(
              chat_id,
              title.replace(/^["']|["']$/g, "").trim(),
            );
          } catch {
            // title generation failure is non-critical
          }
        }

        if (event.usage?.totalTokens != null) {
          try {
            await updateChatTokenCount(chat_id, event.usage.totalTokens);
          } catch {
            // token count update failure is non-critical
          }
        }

        try {
          const allMessages = await listMessagesByChat(chat_id);
          await getOrCreateSummary(chat_id, allMessages);
        } catch {
          // summarization failure is non-critical
        }
      }
    },
  });

  return result.toUIMessageStreamResponse({
    messageMetadata: ({ part }) => {
      if (part.type === "finish") {
        return {
          usage: part.totalUsage,
        };
      }
    },
  });
}
