import { convertToModelMessages, streamText, stepCountIs, generateText } from "ai";
import { getModel } from "@/shared/lib/llm";
import { rewebTool, searchTool } from "@/shared/lib/llm/tools";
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
import { listMessagesByChat, getLastMessageByChatAndRole } from "@/modules/chats/repository";

const EMBEDDING_MODEL = "BAAI/bge-small-en-v1.5";

async function storeEmbedding(messageContent: string, chatId: string, role: string) {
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
    console.error('Failed to store embedding,', e);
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

  let contextMessages = messages;

  if (chat_id && queryText) {
    const hybrid = await buildHybridContext(chat_id, queryText);

    if (hybrid.messages.length > 0) {
      const recentCount = Math.min(messages.length, 10);
      const recentModelMessages = messages.slice(-recentCount);

      contextMessages = [
        ...hybrid.messages
          .filter((m) => m.role === "system")
          .map((m) => ({ role: "system" as const, content: m.content })),
        ...recentModelMessages,
      ];
    }
  }

  const chat = chat_id ? await getChatById(chat_id) : null;
  const autoTitle = !chat?.title && !!chat_id;

  const result = streamText({
    model: await getModel(provider, model),
    messages: await convertToModelMessages(contextMessages),
    tools: { reweb: rewebTool, webSearch: searchTool },
    stopWhen: stepCountIs(160),
    onFinish: async (event) => {
      if (chat_id) {
        const assistantMessage = await createMessage({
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

            await updateChatTitle(chat_id, title.replace(/^["']|["']$/g, "").trim());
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