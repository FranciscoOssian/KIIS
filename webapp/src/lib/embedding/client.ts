const EMBEDDING_URL = process.env.EMBEDDING_URL || "http://localhost:8001";
const EMBEDDING_TOKEN = process.env.EMBEDDING_API_TOKEN || "";

export async function generateEmbedding(text: string): Promise<number[]> {
  const res = await fetch(`${EMBEDDING_URL}/embed`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${EMBEDDING_TOKEN}`,
    },
    body: JSON.stringify({ text }),
  });

  if (!res.ok) {
    throw new Error(`Embedding service error: ${res.status} ${await res.text()}`);
  }

  const data = await res.json();
  if (!Array.isArray(data.embedding)) {
    throw new Error('Embedding service returned invalid embedding format');
  }
  return data.embedding;
}

export async function healthCheck(): Promise<boolean> {
  try {
    const res = await fetch(`${EMBEDDING_URL}/health`);
    return res.ok;
  } catch {
    return false;
  }
}
