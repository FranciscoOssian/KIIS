import { updateChat as updateChatRepo } from "../repository";
import type { UpdateChatInput, Chat } from "../types";

export async function updateChat(id: string, input: UpdateChatInput): Promise<Chat | null> {
  return updateChatRepo(id, input);
}