import { sql } from "@/shared/lib/postgres";
import type { ChatSummary } from "../types";

export async function getSummaryByChatId(chat_id: string): Promise<ChatSummary | null> {
  const [summary] = await sql<ChatSummary[]>`
    SELECT * FROM kiis.chat_summaries
    WHERE chat_id = ${chat_id}
    ORDER BY created_at DESC
    LIMIT 1
  `;
  return summary || null;
}

export async function createSummary(chat_id: string, summary: string): Promise<ChatSummary> {
  const [result] = await sql<ChatSummary[]>`
    INSERT INTO kiis.chat_summaries (chat_id, summary)
    VALUES (${chat_id}, ${summary})
    RETURNING *
  `;
  return result;
}