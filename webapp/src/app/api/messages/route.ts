import { createMessage, listMessages, getChatById } from "@/modules/chats/application";
import { updateChat } from "@/modules/chats/repository";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  const { chat_id, role, content, metadata } = await req.json();

  if (!chat_id || !role) {
    return NextResponse.json(
      { error: "chat_id and role are required" },
      { status: 400 }
    );
  }

  const chat = await getChatById(chat_id);

  if (!chat) {
    return NextResponse.json({ error: "Chat not found" }, { status: 404 });
  }

  const message = await createMessage({
    chat_id,
    role,
    content: content || null,
    metadata: metadata || null,
  });

  await updateChat(chat_id, {});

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

  const result = await listMessages({ chat_id, cursor: cursor || undefined, limit });

  return NextResponse.json({ 
    messages: result.messages.reverse(), 
    nextCursor: result.nextCursor 
  });
}