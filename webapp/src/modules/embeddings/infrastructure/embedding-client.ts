import { ollamaClient } from "@/shared/lib/ollama/client";

export const EMBEDDING_MODEL =
  process.env.OLLAMA_EMBEDDING_MODEL || "qwen3-embedding:0.6b";

const EMBEDDING_DIMENSIONS = parseInt(
  process.env.OLLAMA_EMBEDDING_DIMENSIONS || "1024",
  10,
);

/**
 * Generate embedding for a given text via the Ollama /api/embed endpoint.
 * @param text - The text to embed
 * @returns Embedding vector (1024 dimensions, L2-normalized)
 */
export async function generateEmbedding(text: string): Promise<number[]> {
  const response = await ollamaClient.embed({
    model: EMBEDDING_MODEL,
    input: text,
  });

  const embedding = response.embeddings?.[0];
  if (!embedding || !Array.isArray(embedding)) {
    throw new Error("Ollama returned invalid embedding format");
  }

  if (embedding.length !== EMBEDDING_DIMENSIONS) {
    throw new Error(
      `Embedding dimension mismatch: expected ${EMBEDDING_DIMENSIONS}, got ${embedding.length}`,
    );
  }

  return embedding;
}

/**
 * Batch generate embeddings for multiple texts.
 * @param texts - Array of texts to embed
 * @returns Array of embeddings
 */
export async function generateBatchEmbeddings(
  texts: string[],
): Promise<number[][]> {
  const embeddings: number[][] = [];

  for (const text of texts) {
    const embedding = await generateEmbedding(text);
    embeddings.push(embedding);
  }

  return embeddings;
}

/**
 * Health check for the Ollama server.
 * @returns True if Ollama is available
 */
export async function healthCheck(): Promise<boolean> {
  try {
    await ollamaClient.list();
    return true;
  } catch {
    return false;
  }
}
