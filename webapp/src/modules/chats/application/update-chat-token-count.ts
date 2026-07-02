import { updateChatTokenCount as updateChatTokenCountRepo } from "../repository";

export async function updateChatTokenCount(id: string, tokenCount: number): Promise<void> {
  return updateChatTokenCountRepo(id, tokenCount);
}