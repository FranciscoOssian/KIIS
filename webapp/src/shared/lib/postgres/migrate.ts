import { sql } from "@/shared/lib/postgres";

const SCHEMA_SQL = `
CREATE SCHEMA IF NOT EXISTS kiis;
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS kiis.chats (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL,
    title VARCHAR(255),
    token_count INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE NULL,
    metadata JSONB
);

CREATE TABLE IF NOT EXISTS kiis.messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    chat_id UUID NOT NULL REFERENCES kiis.chats(id) ON DELETE CASCADE,
    role VARCHAR(20) NOT NULL,
    content TEXT,
    timestamp TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    metadata JSONB
);

CREATE TABLE IF NOT EXISTS kiis.tool_calls (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    message_id UUID NOT NULL REFERENCES kiis.messages(id) ON DELETE CASCADE,
    tool_name VARCHAR(100) NOT NULL,
    arguments JSONB,
    result TEXT,
    timestamp TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS kiis.message_embeddings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    message_id UUID NOT NULL REFERENCES kiis.messages(id) ON DELETE CASCADE,
    model VARCHAR(100) NOT NULL,
    embedding vector(1024),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS kiis.chat_summaries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    chat_id UUID NOT NULL REFERENCES kiis.chats(id) ON DELETE CASCADE,
    summary TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_messages_chat_id ON kiis.messages(chat_id);
CREATE INDEX IF NOT EXISTS idx_messages_timestamp ON kiis.messages(timestamp);
CREATE INDEX IF NOT EXISTS idx_tool_calls_message_id ON kiis.tool_calls(message_id);
CREATE INDEX IF NOT EXISTS idx_chats_user_id ON kiis.chats(user_id);
CREATE INDEX IF NOT EXISTS idx_chats_updated_at ON kiis.chats(updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_message_embeddings_message_id ON kiis.message_embeddings(message_id);
CREATE INDEX IF NOT EXISTS idx_chat_summaries_chat_id ON kiis.chat_summaries(chat_id);
`;

export async function runMigration() {
  const statements = SCHEMA_SQL
    .split(";")
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  for (const statement of statements) {
    await sql.unsafe(statement);
  }

  console.log("Migration complete: kiis schema and tables created.");
}