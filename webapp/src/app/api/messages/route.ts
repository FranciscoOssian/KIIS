import { sql, type Chat, type Message } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  const { chat_id, role, content, metadata } = await req.json();

  if (!chat_id || !role) {
    return NextResponse.json(
      { error: "chat_id and role are required" },
      { status: 400 }
    );
  }

  const [chat] = await sql<Pick<Chat, "id">[]>`
    SELECT id FROM kiis.chats WHERE id = ${chat_id} AND deleted_at IS NULL
  `;

  if (!chat) {
    return NextResponse.json({ error: "Chat not found" }, { status: 404 });
  }

  const [message] = await sql<Message[]>`
    INSERT INTO kiis.messages (chat_id, role, content, metadata)
    VALUES (
      ${chat_id},
      ${role},
      ${content || null},
      ${metadata ? sql.json(metadata) : null}::jsonb
    )
    RETURNING *
  `;

  await sql`
    UPDATE kiis.chats SET updated_at = NOW() WHERE id = ${chat_id}
  `;

  return NextResponse.json(message, { status: 201 });
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const chat_id = searchParams.get("chatId");
  const cursor = searchParams.get("cursor");
  const limit = Math.min(parseInt(searchParams.get("limit") || "50"), 200);

  if (!chat_id) {
    return NextResponse.json({ error: "chatId is required" }, { status: 400 });
  }

  const messages = cursor
    ? await sql<Message[]>`
        SELECT * FROM kiis.messages
        WHERE chat_id = ${chat_id}
          AND timestamp < ${cursor}::timestamptz
        ORDER BY timestamp ASC
        LIMIT ${limit}
      `
    : await sql<Message[]>`
        SELECT * FROM kiis.messages
        WHERE chat_id = ${chat_id}
        ORDER BY timestamp ASC
        LIMIT ${limit}
      `;

  const nextCursor =
    messages.length === limit
      ? (messages[messages.length - 1] as Message).timestamp.toISOString()
      : null;

  return NextResponse.json({ messages, nextCursor });
}
