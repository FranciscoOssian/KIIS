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

export type CreateChatInput = {
  user_id: string;
  title?: string | null;
};

export type UpdateChatInput = {
  title?: string | null;
  metadata?: Record<string, unknown> | null;
};

export type ChatListOptions = {
  user_id: string;
  cursor?: string | null;
  limit: number;
};

export type CreateMessageInput = {
  chat_id: string;
  role: "user" | "assistant" | "system" | "tool";
  content?: string | null;
  metadata?: Record<string, unknown> | null;
};

export type MessageListOptions = {
  chat_id: string;
  cursor?: string | null;
  limit: number;
};

export type CreateToolCallInput = {
  message_id: string;
  tool_name: string;
  arguments?: Record<string, unknown> | null;
  result?: string | null;
};