import { createChat, listChats } from "@/modules/chats/application";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  const { user_id, title } = await req.json();

  if (!user_id) {
    return NextResponse.json({ error: "user_id is required" }, { status: 400 });
  }

  const chat = await createChat({ user_id, title: title || null });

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

  const result = await listChats({ user_id, cursor: cursor || undefined, limit });

  return NextResponse.json({ chats: result.chats, nextCursor: result.nextCursor });
}