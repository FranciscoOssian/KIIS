import { getMessageById as getMessageByIdRepo } from "../repository";
import type { Message } from "../types";

export async function getMessageById(id: string): Promise<Message | null> {
  return getMessageByIdRepo(id);
}