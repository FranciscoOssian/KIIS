import { getChatById, updateChatTitle } from "@/modules/chats/application";
import { listMessages } from "@/modules/chats/repository";
import { NextRequest, NextResponse } from "next/server";
import { generateText } from "ai";
import { getModel } from "@/shared/lib/llm";

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const chat = await getChatById(id);

  if (!chat) {
    return NextResponse.json({ error: "Chat not found" }, { status: 404 });
  }

  const { messages } = await listMessages({ chat_id: id, limit: 5 });

  const conversationText = messages
    .map((r) => r.content || "")
    .filter(Boolean)
    .join("\n");

  if (!conversationText) {
    return NextResponse.json({ title: null });
  }

  const { text: title } = await generateText({
    model: await getModel(),
    prompt: `Generate a concise title (max 6 words) for this conversation:\n\n${conversationText}\n\nTitle:`,
  });

  const cleanTitle = title.replace(/^["']|["']$/g, "").trim();

  await updateChatTitle(id, cleanTitle);

  return NextResponse.json({ title: cleanTitle });
}