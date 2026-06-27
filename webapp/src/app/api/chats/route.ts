import { sql, type Chat } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  const { user_id, title } = await req.json();

  if (!user_id) {
    return NextResponse.json({ error: "user_id is required" }, { status: 400 });
  }

  const [chat] = await sql<Chat[]>`
    INSERT INTO kiis.chats (user_id, title)
    VALUES (${user_id}, ${title || null})
    RETURNING *
  `;

  return NextResponse.json(chat, { status: 201 });
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const user_id = searchParams.get("user_id");
  const cursor = searchParams.get("cursor");
  const limit = Math.min(parseInt(searchParams.get("limit") || "50"), 100);

  if (!user_id) {
    return NextResponse.json({ error: "user_id is required" }, { status: 400 });
  }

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

  const nextCursor =
    chats.length === limit
      ? (chats[chats.length - 1] as Chat).updated_at.toISOString()
      : null;

  return NextResponse.json({ chats, nextCursor });
}
