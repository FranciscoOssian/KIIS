import { listToolCallsByMessage as listToolCallsByMessageRepo } from "../repository";
import type { ToolCall } from "../types";

export async function listToolCallsByMessage(message_id: string): Promise<ToolCall[]> {
  return listToolCallsByMessageRepo(message_id);
}