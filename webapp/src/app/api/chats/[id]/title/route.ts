import { sql } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";
import { generateText } from "ai";
import { getModel } from "@/lib/llm/providers";

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const [chat] = await sql`
    SELECT * FROM kiis.chats WHERE id = ${id} AND deleted_at IS NULL
  `;

  if (!chat) {
    return NextResponse.json({ error: "Chat not found" }, { status: 404 });
  }

  const rows = await sql<{ content: string | null }[]>`
    SELECT content FROM kiis.messages
    WHERE chat_id = ${id}
    ORDER BY timestamp ASC
    LIMIT 5
  `;

  const conversationText = rows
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

  await sql`
    UPDATE kiis.chats
    SET title = ${cleanTitle}, updated_at = NOW()
    WHERE id = ${id}
  `;

  return NextResponse.json({ title: cleanTitle });
}
