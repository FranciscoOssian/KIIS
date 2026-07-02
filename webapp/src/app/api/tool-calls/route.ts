import { createToolCall, listToolCallsByMessage } from "@/modules/chats/application";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  const { message_id, tool_name, arguments: args, result } = await req.json();

  if (!message_id || !tool_name) {
    return NextResponse.json(
      { error: "message_id and tool_name are required" },
      { status: 400 }
    );
  }

  const toolCall = await createToolCall({
    message_id,
    tool_name,
    arguments: args || null,
    result: result || null,
  });

  return NextResponse.json(toolCall, { status: 201 });
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const message_id = searchParams.get("messageId");

  if (!message_id) {
    return NextResponse.json(
      { error: "messageId is required" },
      { status: 400 }
    );
  }

  const toolCalls = await listToolCallsByMessage(message_id);

  return NextResponse.json({ toolCalls });
}