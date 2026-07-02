import { createEmbedding as createEmbeddingRepo } from "../repository";
import { generateEmbedding as generateEmbeddingInfra } from "../infrastructure";
import type { CreateEmbeddingInput } from "../types";

const EMBEDDING_MODEL = "BAAI/bge-small-en-v1.5";

export async function generateAndStoreEmbedding(message_id: string): Promise<void> {
  const embedding = await generateEmbeddingInfra(message_id.toString());
  await createEmbeddingRepo({
    message_id,
    model: EMBEDDING_MODEL,
    embedding,
  });
}