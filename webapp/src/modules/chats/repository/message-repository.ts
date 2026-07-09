import { sql, type JSONValue } from "@/shared/lib/postgres";
import type { Message, CreateMessageInput, MessageListOptions } from "../types";

export async function createMessage(input: CreateMessageInput): Promise<Message> {
  const metadataJson = input.metadata ? input.metadata as unknown as JSONValue : null;
  const [message] = await sql<Message[]>`
    INSERT INTO kiis.messages (chat_id, role, content, metadata)
    VALUES (
      ${input.chat_id},
      ${input.role},
      ${input.content || null},
      ${metadataJson ? sql.json(metadataJson) : null}::jsonb
    )
    RETURNING *
  `;
  return message;
}

export async function getMessageById(id: string): Promise<Message | null> {
  const [message] = await sql<Message[]>`
    SELECT * FROM kiis.messages WHERE id = ${id}
  `;
  return message || null;
}

export async function listMessages(options: MessageListOptions): Promise<{ messages: Message[]; nextCursor: string | null }> {
  const { chat_id, cursor, limit } = options;

  const messages = cursor
    ? await sql<Message[]>`
        SELECT * FROM kiis.messages
        WHERE chat_id = ${chat_id}
          AND timestamp > ${cursor}::timestamptz
        ORDER BY timestamp DESC
        LIMIT ${limit}
      `
    : await sql<Message[]>`
        SELECT * FROM kiis.messages
        WHERE chat_id = ${chat_id}
        ORDER BY timestamp DESC
        LIMIT ${limit}
      `;

  const nextCursor = messages.length === limit
    ? messages[messages.length - 1].timestamp.toISOString()
    : null;

  return { messages, nextCursor };
}

export async function listMessagesByChat(chat_id: string): Promise<Message[]> {
  const messages = await sql<Message[]>`
    SELECT * FROM kiis.messages
    WHERE chat_id = ${chat_id}
    ORDER BY timestamp ASC
  `;
  return messages;
}

export async function getLastMessageByChatAndRole(chat_id: string, role: string): Promise<Message | null> {
  const [message] = await sql<Message[]>`
    SELECT * FROM kiis.messages
    WHERE chat_id = ${chat_id} AND role = ${role}
    ORDER BY timestamp DESC
    LIMIT 1
  `;
  return message || null;
}