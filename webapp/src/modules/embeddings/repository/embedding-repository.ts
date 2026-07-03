import { sql } from "@/shared/lib/postgres";
import type { MessageEmbedding, CreateEmbeddingInput } from "../types";

export async function createEmbedding(input: CreateEmbeddingInput): Promise<MessageEmbedding> {
  const [embedding] = await sql<MessageEmbedding[]>`
    INSERT INTO kiis.message_embeddings (message_id, model, embedding)
    VALUES (${input.message_id}, ${input.model}, ${'[' + input.embedding + ']'}::vector)
    RETURNING *
  `;
  return embedding;
}

export async function getEmbeddingsByMessage(message_id: string): Promise<MessageEmbedding[]> {
  const embeddings = await sql<MessageEmbedding[]>`
    SELECT * FROM kiis.message_embeddings
    WHERE message_id = ${message_id}
    ORDER BY created_at DESC
  `;
  return embeddings;
}

export async function getLatestEmbeddingsByMessages(messageIds: string[]): Promise<{ message_id: string; embedding: number[] }[]> {
  const embeddings = await sql<{ message_id: string; embedding: string }[]>`
    SELECT DISTINCT ON (message_id) message_id, embedding
    FROM kiis.message_embeddings
    WHERE message_id = ANY(${messageIds}::uuid[])
    ORDER BY message_id, created_at DESC
  `;
  return embeddings.map(e => ({
    ...e,
    embedding: JSON.parse(e.embedding) as number[],
  }));
}