import { listMessagesByChat, getChatById } from "@/modules/chats/repository";
import { getSummaryByChatId } from "@/modules/summaries/repository";
import { getLatestEmbeddingsByMessages } from "@/modules/embeddings/repository";
import { generateEmbedding } from "@/modules/embeddings/infrastructure";
import type { Message } from "@/modules/chats/types";

const RECENT_MESSAGE_COUNT = 60;
const MAX_CONTEXT_TOKENS = 64000;

function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

export async function findRelevantHistory(
  query: string,
  chatId: string,
  excludeIds: string[]
): Promise<Message[]> {
  try {
    const queryEmbedding = await generateEmbedding(query);

    const candidates = await listMessagesByChat(chatId);
    const filteredCandidates = candidates.filter(
      (m) => !excludeIds.includes(m.id)
    );

    if (filteredCandidates.length === 0) return [];

    const embeddings = await getLatestEmbeddingsByMessages(
      filteredCandidates.map((c) => c.id)
    );

    const embeddingMap = new Map(
      embeddings.map((e) => [e.message_id, e.embedding])
    );

    const scored = filteredCandidates
      .filter((m) => embeddingMap.has(m.id))
      .map((m) => ({
        message: m,
        score: cosineSimilarity(queryEmbedding, embeddingMap.get(m.id)!),
      }))
      .sort((a, b) => b.score - a.score)
      .filter((s) => s.score > 0.5)
      .slice(0, 10);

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
  isHybrid: boolean;
  totalMessages: number;
  recentMessageCount: number;
}> {
  const allMessages = await listMessagesByChat(chatId);

  const chat = await getChatById(chatId);
  const token_count = chat?.token_count ?? 0;

  if (token_count <= MAX_CONTEXT_TOKENS) {
    return {
      messages: allMessages.map((m) => ({
        role: m.role,
        content: m.content || "",
      })),
      summary: null,
      relevantMessages: [],
      isHybrid: false,
      totalMessages: allMessages.length,
      recentMessageCount: allMessages.length,
    };
  }

  const recentMessages = allMessages.slice(-RECENT_MESSAGE_COUNT);
  const recentIds = recentMessages.map((m) => m.id);

  const summaryResult = await getSummaryByChatId(chatId);
  const summary = summaryResult?.summary || null;

  const relevantMessages = await findRelevantHistory(
    queryMessage,
    chatId,
    recentIds
  );

  const contextMessages: Array<{ role: string; content: string }> = [];

  if (summary) {
    contextMessages.push({
      role: "system",
      content: `Previous conversation summary: ${summary}`,
    });
  }

  let temp = '<retrieved_memory>';
  for (const msg of relevantMessages) {
    temp += `<role type="${msg.role}">${msg.content}</role>\n`;
  }
  temp += `</retrieved_memory>`;
  if (temp !== '<retrieved_memory></retrieved_memory>') {
    contextMessages.push({ role: "system", content: temp });
  }

  for (const msg of recentMessages) {
    contextMessages.push({ role: msg.role, content: msg.content || "" });
  }

  return { 
    messages: contextMessages, 
    summary, 
    relevantMessages,
    isHybrid: true,
    totalMessages: allMessages.length,
    recentMessageCount: recentMessages.length,
  };
}