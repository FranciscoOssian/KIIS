import { createEmbedding as createEmbeddingRepo } from "../repository";
import { generateEmbedding as generateEmbeddingInfra, EMBEDDING_MODEL } from "../infrastructure";
import type { CreateEmbeddingInput } from "../types";

export async function generateAndStoreEmbedding(message_id: string): Promise<void> {
  const embedding = await generateEmbeddingInfra(message_id.toString());
  await createEmbeddingRepo({
    message_id,
    model: EMBEDDING_MODEL,
    embedding,
  });
}