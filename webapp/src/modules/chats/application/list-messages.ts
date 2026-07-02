import { listMessages as listMessagesRepo } from "../repository";
import type { MessageListOptions, Message } from "../types";

export async function listMessages(options: MessageListOptions): Promise<{ messages: Message[]; nextCursor: string | null }> {
  return listMessagesRepo(options);
}