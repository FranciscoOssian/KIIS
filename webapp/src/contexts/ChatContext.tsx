"use client";

import {
  createContext,
  useContext,
  useCallback,
  useEffect,
  useState,
  type ReactNode,
} from "react";

type Chat = {
  id: string;
  user_id: string;
  title: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  metadata: Record<string, unknown> | null;
};

type ChatContextValue = {
  userId: string;
  chats: Chat[];
  loading: boolean;
  createChat: () => Promise<string>;
  deleteChat: (id: string) => Promise<void>;
  renameChat: (id: string, title: string) => Promise<void>;
  refreshChats: () => Promise<void>;
};

const ChatContext = createContext<ChatContextValue | null>(null);

export function ChatProvider({ children }: { children: ReactNode }) {
  const [chats, setChats] = useState<Chat[]>([]);
  const [loading, setLoading] = useState(true);
  const [userId] = useState(() => {
    let id = (typeof window !== 'undefined' && window.localStorage?.getItem("kiis_user_id")) ?? null;
    if (!id) {
      id = crypto.randomUUID();
      if (typeof window !== 'undefined') {
        window.localStorage.setItem("kiis_user_id", id);
      }
    }
    return id;
  });

  useEffect(() => {
    if (!userId) return;

    fetch(`/api/chats?user_id=${userId}`)
      .then((res) => res.json())
      .then((data) => setChats(data.chats))
      .finally(() => setLoading(false));
  }, [userId]);

  const refreshChats = useCallback(async () => {
    if (!userId) return;
    const res = await fetch(`/api/chats?user_id=${userId}`);
    const data = await res.json();
    setChats(data.chats);
  }, [userId]);

  const createChat = useCallback(async () => {
    const res = await fetch("/api/chats", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ user_id: userId, title: null }),
    });
    const chat = await res.json();
    setChats((prev) => [chat, ...prev]);
    return chat.id as string;
  }, [userId]);

  const deleteChat = useCallback(async (id: string) => {
    await fetch(`/api/chats/${id}`, { method: "DELETE" });
    setChats((prev) => prev.filter((c) => c.id !== id));
  }, []);

  const renameChat = useCallback(async (id: string, title: string) => {
    await fetch(`/api/chats/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title }),
    });
    setChats((prev) =>
      prev.map((c) => (c.id === id ? { ...c, title } : c))
    );
  }, []);

  return (
    <ChatContext.Provider
      value={{
        userId,
        chats,
        loading,
        createChat,
        deleteChat,
        renameChat,
        refreshChats,
      }}
    >
      {children}
    </ChatContext.Provider>
  );
}

export function useChatContext() {
  const ctx = useContext(ChatContext);
  if (!ctx) throw new Error("useChatContext must be used within ChatProvider");
  return ctx;
}