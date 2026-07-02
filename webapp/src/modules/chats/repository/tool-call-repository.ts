import { sql, type JSONValue } from "@/shared/lib/postgres";
import type { ToolCall, CreateToolCallInput } from "../types";

export async function createToolCall(input: CreateToolCallInput): Promise<ToolCall> {
  const argumentsJson = input.arguments ? input.arguments as unknown as JSONValue : null;
  const [toolCall] = await sql<ToolCall[]>`
    INSERT INTO kiis.tool_calls (message_id, tool_name, arguments, result)
    VALUES (
      ${input.message_id},
      ${input.tool_name},
      ${argumentsJson ? sql.json(argumentsJson) : null}::jsonb,
      ${input.result || null}
    )
    RETURNING *
  `;
  return toolCall;
}

export async function listToolCallsByMessage(message_id: string): Promise<ToolCall[]> {
  const toolCalls = await sql<ToolCall[]>`
    SELECT * FROM kiis.tool_calls
    WHERE message_id = ${message_id}
    ORDER BY timestamp ASC
  `;
  return toolCalls;
}