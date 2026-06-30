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

export async function POST(req: NextRequest) {
  const { messages, chat_id, provider, model } = await req.json();

  // Ensure messages is always an array
  const safeMessages = Array.isArray(messages) ? messages : [];

  const lastUserMessage = safeMessages[safeMessages.length - 1];
  const queryText =
    lastUserMessage?.parts?.find((p: { type: string }) => p.type === "text")
      ?.text || "";

  if (lastUserMessage?.role === "user" && chat_id) {
    await sql`
      INSERT INTO kiis.messages (chat_id, role, content, metadata)
      VALUES (${chat_id}, 'user', ${queryText || null}, ${sql.json({ source: "chat" })}::jsonb)
    `;
  }

  let contextMessages = safeMessages;

  if (chat_id && queryText) {
    const hybrid = await buildHybridContext(chat_id, queryText);

    if (hybrid && hybrid.messages && hybrid.messages.length > 0) {
      // Use the hybrid context messages instead of original messages
      contextMessages = [
        ...hybrid.messages
          .filter((m) => m.role === "system")
          .map((m) => ({ role: "system" as const, content: m.content })),
        ...hybrid.messages.filter((m) => m.role !== "system"),
      ];
    }
  }

  let contextMessages = messages || [];

  if (chat_id && queryText) {
    const hybrid = await buildHybridContext(chat_id, queryText);

    if (hybrid.messages && hybrid.messages.length > 0) {
      // Use the hybrid context messages instead of original messages
      contextMessages = [
        ...hybrid.messages
          .filter((m) => m.role === "system")
          .map((m) => ({ role: "system" as const, content: m.content })),
        ...hybrid.messages.filter((m) => m.role !== "system"),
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
        await sql`
          INSERT INTO kiis.messages (chat_id, role, content, metadata)
          VALUES (${chat_id}, 'assistant', ${event.text}, ${sql.json({ finishReason: event.finishReason })}::jsonb)
        `;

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

        if (queryText) {
          try {
            const embedding = await generateEmbedding(queryText);
            await sql`
              INSERT INTO kiis.message_embeddings (message_id, model, embedding)
              VALUES (
                (SELECT id FROM kiis.messages WHERE chat_id = ${chat_id} AND role = 'user' ORDER BY timestamp DESC LIMIT 1),
                ${EMBEDDING_MODEL},
                ${sql.json(embedding)}::vector(768)
              )
            `;
          } catch {
            // embedding failure is non-critical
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
