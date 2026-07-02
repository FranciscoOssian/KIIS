import { sql, type JSONValue } from "@/shared/lib/postgres";
import type { Chat, CreateChatInput, UpdateChatInput, ChatListOptions } from "../types";

export async function createChat(input: CreateChatInput): Promise<Chat> {
  const [chat] = await sql<Chat[]>`
    INSERT INTO kiis.chats (user_id, title)
    VALUES (${input.user_id}, ${input.title || null})
    RETURNING *
  `;
  return chat;
}

export async function getChatById(id: string): Promise<Chat | null> {
  const [chat] = await sql<Chat[]>`
    SELECT * FROM kiis.chats WHERE id = ${id} AND deleted_at IS NULL
  `;
  return chat || null;
}

export async function updateChat(id: string, input: UpdateChatInput): Promise<Chat | null> {
  const metadataJson = input.metadata ? input.metadata as unknown as JSONValue : null;
  const [chat] = await sql<Chat[]>`
    UPDATE kiis.chats
    SET 
      title = COALESCE(${input.title || null}, title),
      metadata = COALESCE(${metadataJson ? sql.json(metadataJson) : null}::jsonb, metadata),
      updated_at = NOW()
    WHERE id = ${id} AND deleted_at IS NULL
    RETURNING *
  `;
  return chat || null;
}

export async function deleteChat(id: string): Promise<boolean> {
  const [result] = await sql<Pick<Chat, "id">[]>`
    UPDATE kiis.chats
    SET deleted_at = NOW(), updated_at = NOW()
    WHERE id = ${id} AND deleted_at IS NULL
    RETURNING id
  `;
  return !!result;
}

export async function listChats(options: ChatListOptions): Promise<{ chats: Chat[]; nextCursor: string | null }> {
  const { user_id, cursor, limit } = options;
  
  const chats = cursor
    ? await sql<Chat[]>`
        SELECT * FROM kiis.chats
        WHERE user_id = ${user_id}
          AND deleted_at IS NULL
          AND updated_at < ${cursor}::timestamptz
        ORDER BY updated_at DESC
        LIMIT ${limit}
      `
    : await sql<Chat[]>`
        SELECT * FROM kiis.chats
        WHERE user_id = ${user_id} AND deleted_at IS NULL
        ORDER BY updated_at DESC
        LIMIT ${limit}
      `;

  const nextCursor = chats.length === limit
    ? chats[chats.length - 1].updated_at.toISOString()
    : null;

  return { chats, nextCursor };
}

export async function updateChatTokenCount(id: string, tokenCount: number): Promise<void> {
  await sql`
    UPDATE kiis.chats
    SET token_count = COALESCE(token_count, 0) + ${tokenCount},
        updated_at = NOW()
    WHERE id = ${id}
  `;
}

export async function updateChatTitle(id: string, title: string): Promise<void> {
  await sql`
    UPDATE kiis.chats
    SET title = ${title}, updated_at = NOW()
    WHERE id = ${id}
  `;
}