import { deleteChat as deleteChatRepo } from "../repository";

export async function deleteChat(id: string): Promise<boolean> {
  return deleteChatRepo(id);
}