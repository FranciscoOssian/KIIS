import { createChat as createChatRepo } from "../repository";
import type { CreateChatInput, Chat } from "../types";

export async function createChat(input: CreateChatInput): Promise<Chat> {
  return createChatRepo(input);
}