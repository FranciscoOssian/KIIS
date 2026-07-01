import postgres from "postgres";

const globalForSql = globalThis as unknown as { sql: postgres.Sql | undefined };

export const sql =
  globalForSql.sql ??
  postgres(process.env.DATABASE_URL!, {
    ssl: "require",
    max: 5,
    idle_timeout: 30,
  });

if (process.env.NODE_ENV !== "production") {
  globalForSql.sql = sql;
}

export type Chat = {
  id: string;
  user_id: string;
  title: string | null;
  token_count: number | null;
  created_at: Date;
  updated_at: Date;
  deleted_at: Date | null;
  metadata: Record<string, unknown> | null;
};

export type Message = {
  id: string;
  chat_id: string;
  role: "user" | "assistant" | "system" | "tool";
  content: string | null;
  timestamp: Date;
  metadata: Record<string, unknown> | null;
};

export type ToolCall = {
  id: string;
  message_id: string;
  tool_name: string;
  arguments: Record<string, unknown> | null;
  result: string | null;
  timestamp: Date;
};

export type MessageEmbedding = {
  id: string;
  message_id: string;
  model: string;
  embedding: number[];
  created_at: Date;
};

export type ChatSummary = {
  id: string;
  chat_id: string;
  summary: string;
  created_at: Date;
};

export type TokenUsage = {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
};
