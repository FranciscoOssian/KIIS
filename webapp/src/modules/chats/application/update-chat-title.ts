import { updateChatTitle as updateChatTitleRepo } from "../repository";

export async function updateChatTitle(id: string, title: string): Promise<void> {
  return updateChatTitleRepo(id, title);
}