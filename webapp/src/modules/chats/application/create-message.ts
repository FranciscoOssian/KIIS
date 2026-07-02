import { createMessage as createMessageRepo } from "../repository";
import type { CreateMessageInput, Message } from "../types";

export async function createMessage(input: CreateMessageInput): Promise<Message> {
  return createMessageRepo(input);
}