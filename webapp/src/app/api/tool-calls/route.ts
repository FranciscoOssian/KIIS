import { sql, type ToolCall } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  const { message_id, tool_name, arguments: args, result } = await req.json();

  if (!message_id || !tool_name) {
    return NextResponse.json(
      { error: "message_id and tool_name are required" },
      { status: 400 }
    );
  }

  const [toolCall] = await sql<ToolCall[]>`
    INSERT INTO kiis.tool_calls (message_id, tool_name, arguments, result)
    VALUES (
      ${message_id},
      ${tool_name},
      ${args ? sql.json(args) : null}::jsonb,
      ${result || null}
    )
    RETURNING *
  `;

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

  const toolCalls = await sql<ToolCall[]>`
    SELECT * FROM kiis.tool_calls
    WHERE message_id = ${message_id}
    ORDER BY timestamp ASC
  `;

  return NextResponse.json({ toolCalls });
}
