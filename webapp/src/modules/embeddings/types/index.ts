export type MessageEmbedding = {
  id: string;
  message_id: string;
  model: string;
  embedding: number[];
  created_at: Date;
};

export type CreateEmbeddingInput = {
  message_id: string;
  model: string;
  embedding: number[];
};