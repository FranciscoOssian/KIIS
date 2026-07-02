import { listChats as listChatsRepo } from "../repository";
import type { ChatListOptions, Chat } from "../types";

export async function listChats(options: ChatListOptions): Promise<{ chats: Chat[]; nextCursor: string | null }> {
  return listChatsRepo(options);
}