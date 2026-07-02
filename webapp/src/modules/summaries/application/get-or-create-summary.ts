import { getSummaryByChatId as getSummaryByChatIdRepo, createSummary as createSummaryRepo } from "../repository";
import { generateText } from "ai";
import { getModel } from "@/shared/lib/llm";
import type { Message } from "@/modules/chats/types";
import type { ChatSummary } from "../types";

const RECENT_MESSAGE_COUNT = 10;

export async function getOrCreateSummary(chat_id: string, messages: Message[]): Promise<ChatSummary | null> {
  const existing = await getSummaryByChatIdRepo(chat_id);
  if (existing) return existing;

  if (messages.length <= RECENT_MESSAGE_COUNT) return null;

  const textToSummarize = messages
    .slice(0, -RECENT_MESSAGE_COUNT)
    .map((m) => `${m.role}: ${m.content}`)
    .join("\n");

  if (textToSummarize.length > 0) {
    const { text: summary } = await generateText({
      model: await getModel(),
      prompt: `Summarize the following conversation concisely, capturing key topics, questions, and findings:\n\n${textToSummarize}\n\nSummary:`,
    });

    const createdSummary = await createSummaryRepo(chat_id, summary);
    return createdSummary;
  }

  return null;
}