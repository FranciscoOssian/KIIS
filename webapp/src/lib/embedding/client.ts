const EMBEDDING_URL = process.env.EMBEDDING_URL || "http://localhost:8001";
const EMBEDDING_TOKEN = process.env.REWEB_API_TOKEN || "";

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
  return data.embedding as number[];
}

export async function healthCheck(): Promise<boolean> {
  try {
    const res = await fetch(`${EMBEDDING_URL}/health`);
    return res.ok;
  } catch {
    return false;
  }
}
