import { sql, type Message, type ChatSummary } from "@/lib/db";
import { generateText } from "ai";
import { getModel } from "@/lib/llm/providers";
import { generateEmbedding } from "@/lib/embedding/client";

const RECENT_MESSAGE_COUNT = 10;
const MAX_CONTEXT_TOKENS = 64000;
const SUMMARY_MODEL = "qwen";

function estimateTokens(text: string): number {
  return Math.ceil(text.length / 3);
}

function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

export async function getOrCreateSummary(
  chatId: string,
  messages: Message[]
): Promise<string | null> {
  const existing = await sql<ChatSummary[]>`
    SELECT * FROM kiis.chat_summaries
    WHERE chat_id = ${chatId}
    ORDER BY created_at DESC
    LIMIT 1
  `;

  if (existing.length > 0) return existing[0].summary;

  if (messages.length <= RECENT_MESSAGE_COUNT) return null;

  const textToSummarize = messages
    .slice(0, -RECENT_MESSAGE_COUNT)
    .map((m) => `${m.role}: ${m.content}`)
    .join("\n");

  if (estimateTokens(textToSummarize) > MAX_CONTEXT_TOKENS / 2) {
    const { text: summary } = await generateText({
      model: getModel(SUMMARY_MODEL),
      prompt: `Summarize the following conversation concisely, capturing key topics, questions, and findings:\n\n${textToSummarize}\n\nSummary:`,
    });

    await sql`
      INSERT INTO kiis.chat_summaries (chat_id, summary)
      VALUES (${chatId}, ${summary})
    `;

    return summary;
  }

  return null;
}

export async function findRelevantHistory(
  query: string,
  chatId: string,
  excludeIds: string[]
): Promise<Message[]> {
  try {
    const queryEmbedding = await generateEmbedding(query);

    const candidates = await sql<Message[]>`
      SELECT m.* FROM kiis.messages m
      INNER JOIN kiis.message_embeddings e ON e.message_id = m.id
      WHERE m.chat_id = ${chatId}
        AND m.id != ALL(${excludeIds}::uuid[])
      ORDER BY m.timestamp ASC
    `;

    if (candidates.length === 0) return [];

    const embeddings = await sql<{ message_id: string; embedding: number[] }[]>`
      SELECT DISTINCT ON (message_id) message_id, embedding
      FROM kiis.message_embeddings
      WHERE message_id = ANY(${candidates.map((c) => c.id)}::uuid[])
      ORDER BY message_id, created_at DESC
    `;

    const embeddingMap = new Map(
      embeddings.map((e) => [e.message_id, e.embedding])
    );

    const scored = candidates
      .filter((m) => embeddingMap.has(m.id))
      .map((m) => ({
        message: m,
        score: cosineSimilarity(queryEmbedding, embeddingMap.get(m.id)!),
      }))
      .sort((a, b) => b.score - a.score)
      .filter((s) => s.score > 0.5)
      .slice(0, 5);

    return scored.map((s) => s.message);
  } catch {
    return [];
  }
}

export async function buildHybridContext(
  chatId: string,
  queryMessage: string
): Promise<{
  messages: Array<{ role: string; content: string }>;
  summary: string | null;
  relevantMessages: Message[];
}> {
  const allMessages = await sql<Message[]>`
    SELECT * FROM kiis.messages
    WHERE chat_id = ${chatId}
    ORDER BY timestamp ASC
  `;

  const totalTokens = allMessages.reduce(
    (sum, m) => sum + estimateTokens(m.content || ""),
    0
  );

  if (totalTokens <= MAX_CONTEXT_TOKENS) {
    return {
      messages: allMessages.map((m) => ({
        role: m.role,
        content: m.content || "",
      })),
      summary: null,
      relevantMessages: [],
    };
  }

  const recentMessages = allMessages.slice(-RECENT_MESSAGE_COUNT);
  const olderMessages = allMessages.slice(0, -RECENT_MESSAGE_COUNT);
  const olderIds = olderMessages.map((m) => m.id);

  const summary = await getOrCreateSummary(chatId, allMessages);

  const relevantMessages = await findRelevantHistory(
    queryMessage,
    chatId,
    olderIds
  );

  const contextMessages: Array<{ role: string; content: string }> = [];

  if (summary) {
    contextMessages.push({
      role: "system",
      content: `Previous conversation summary: ${summary}`,
    });
  }

  for (const msg of relevantMessages) {
    contextMessages.push({ role: msg.role, content: msg.content || "" });
  }

  for (const msg of recentMessages) {
    contextMessages.push({ role: msg.role, content: msg.content || "" });
  }

  return { messages: contextMessages, summary, relevantMessages };
}
