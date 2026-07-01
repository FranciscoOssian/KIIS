import { convertToModelMessages, streamText, stepCountIs, generateText } from "ai";
import { getModel } from "@/lib/llm/providers";
import { rewebTool } from "@/lib/llm/tools/reweb";
import { searchTool } from "@/lib/llm/tools/webSearch";
import { sql, type Chat } from "@/lib/db";
import { NextRequest } from "next/server";
import {
  buildHybridContext,
  getOrCreateSummary,
} from "@/lib/chat/context-manager";
import { generateEmbedding } from "@/lib/embedding/client";

const EMBEDDING_MODEL = "BAAI/bge-small-en-v1.5";

async function storeEmbedding(messageContent: string, chatId: string, role: string) {
  if (!messageContent) return;
  try {
    const embedding = await generateEmbedding(messageContent);
    const [row] = await sql<{ id: string }[]>`
      SELECT id FROM kiis.messages WHERE chat_id = ${chatId} AND role = ${role} ORDER BY timestamp DESC LIMIT 1
    `;
    if (!row) return;
    await sql`
      INSERT INTO kiis.message_embeddings (message_id, model, embedding)
      VALUES (${row.id}, ${EMBEDDING_MODEL}, ${'[' + embedding + ']'})
    `;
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
    await sql`
      INSERT INTO kiis.messages (chat_id, role, content, metadata)
      VALUES (${chat_id}, 'user', ${queryText || null}, ${sql.json({ source: "chat" })}::jsonb)
    `;

    // Store embedding for this user message immediately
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

  const [{ title: existingTitle }] = chat_id
    ? await sql<Pick<Chat, "title">[]>`
        SELECT title FROM kiis.chats WHERE id = ${chat_id}
      `
    : [{ title: null }];
  const autoTitle = !existingTitle && !!chat_id;

  const result = streamText({
    model: await getModel(provider, model),
    messages: await convertToModelMessages(contextMessages),
    tools: { reweb: rewebTool, webSearch: searchTool },
    stopWhen: stepCountIs(160),
    onFinish: async (event) => {
      if (chat_id) {
        const assistantMessageId = await sql<{ id: string }[]>`
          INSERT INTO kiis.messages (chat_id, role, content, metadata)
          VALUES (${chat_id}, 'assistant', ${event.text}, ${sql.json({ finishReason: event.finishReason })}::jsonb)
          RETURNING id
        `;

        // Store embedding for assistant message immediately
        await storeEmbedding(event.text, chat_id, "assistant");

        if (autoTitle) {
          try {
            const { text: title } = await generateText({
              model: await getModel(provider, model),
              prompt: `Generate a concise title (max 6 words) for this conversation:\n\n${queryText}\n\nTitle:`,
            });

            await sql`
              UPDATE kiis.chats
              SET title = ${title.replace(/^["']|["']$/g, "").trim()},
                  updated_at = NOW()
              WHERE id = ${chat_id}
            `;
          } catch {
            // title generation failure is non-critical
          }
        }

        if (event.usage?.totalTokens != null) {
          try {
            await sql`
              UPDATE kiis.chats
              SET token_count = COALESCE(token_count, 0) + ${event.usage.totalTokens},
                  updated_at = NOW()
              WHERE id = ${chat_id}
            `;
          } catch {
            // token count update failure is non-critical
          }
        }

        try {
          await getOrCreateSummary(
            chat_id,
            await sql`
              SELECT * FROM kiis.messages WHERE chat_id = ${chat_id} ORDER BY timestamp ASC
            `
          );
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
