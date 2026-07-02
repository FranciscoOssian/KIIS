import { getChatById as getChatByIdRepo } from "../repository";
import type { Chat } from "../types";

export async function getChatById(id: string): Promise<Chat | null> {
  return getChatByIdRepo(id);
}