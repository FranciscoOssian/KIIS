"use client";

import { useState } from "react";
import { useChatContext } from "@/contexts/ChatContext";
import { useParams, useRouter } from "next/navigation";
import SettingsPanel from "@/components/settings/SettingsPanel";

type Tab = "chats" | "settings";

export default function ChatSidebar() {
  const [tab, setTab] = useState<Tab>("chats");
  const { chats, loading, createChat, deleteChat } = useChatContext();
  const params = useParams();
  const router = useRouter();

  const activeChatId =
    typeof params?.id === "string" ? params.id : null;

  const handleNewChat = async () => {
    const id = await createChat();
    router.push(`/chats/${id}`);
  };

  const handleDelete = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    await deleteChat(id);
    if (activeChatId === id) {
      router.push("/");
    }
  };

  return (
    <aside className="w-72 border-r flex flex-col h-full bg-neutral-50 dark:bg-neutral-900">
      <div className="flex border-b text-xs">
        <button
          onClick={() => setTab("chats")}
          className={`flex-1 px-3 py-2 font-medium transition-colors ${
            tab === "chats"
              ? "bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 border-b-2 border-blue-500"
              : "text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-300"
          }`}
        >
          Chats
        </button>
        <button
          onClick={() => setTab("settings")}
          className={`flex-1 px-3 py-2 font-medium transition-colors ${
            tab === "settings"
              ? "bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 border-b-2 border-blue-500"
              : "text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-300"
          }`}
        >
          Settings
        </button>
      </div>

      {tab === "chats" ? (
        <>
          <div className="p-3 border-b">
            <button
              onClick={handleNewChat}
              className="w-full border border-dashed rounded-lg px-3 py-2 text-sm hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
            >
              + New chat
            </button>
          </div>

          <nav className="flex-1 overflow-y-auto p-2 space-y-1">
            {loading && chats.length === 0 && (
              <p className="text-xs text-neutral-400 text-center py-4">
                Loading...
              </p>
            )}

            {!loading && chats.length === 0 && (
              <p className="text-xs text-neutral-400 text-center py-4">
                No conversations yet
              </p>
            )}

            {chats.map((chat) => (
              <div
                key={chat.id}
                className={`group flex items-center gap-1 rounded-lg px-3 py-2 cursor-pointer text-sm transition-colors ${
                  activeChatId === chat.id
                    ? "bg-neutral-200 dark:bg-neutral-700"
                    : "hover:bg-neutral-100 dark:hover:bg-neutral-800"
                }`}
                onClick={() => router.push(`/chats/${chat.id}`)}
              >
                <span className="flex-1 truncate">
                  {chat.title || "New conversation"}
                </span>
                <button
                  onClick={(e) => handleDelete(e, chat.id)}
                  className="opacity-0 group-hover:opacity-100 text-neutral-400 hover:text-red-500 transition-all text-xs px-1"
                  title="Delete chat"
                >
                  ✕
                </button>
              </div>
            ))}
          </nav>
        </>
      ) : (
        <SettingsPanel />
      )}
    </aside>
  );
}
