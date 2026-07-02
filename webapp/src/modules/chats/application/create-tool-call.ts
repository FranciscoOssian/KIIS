import { createToolCall as createToolCallRepo } from "../repository";
import type { CreateToolCallInput, ToolCall } from "../types";

export async function createToolCall(input: CreateToolCallInput): Promise<ToolCall> {
  return createToolCallRepo(input);
}