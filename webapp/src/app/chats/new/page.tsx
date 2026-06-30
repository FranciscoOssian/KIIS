"use client";

import { useEffect } from "react";
import { useChatContext } from "@/contexts/ChatContext";

export default function NewChatPage() {
  const { createChat } = useChatContext();

  useEffect(() => {
    const createNewChat = async () => {
      const newChatId = await createChat();
      window.location.href = `/chats/${newChatId}`;
    };

    createNewChat();
  }, [createChat]);

  return (
    <div className="flex-1 flex items-center justify-center">
      <p className="text-muted-foreground">Creating new conversation...</p>
    </div>
  );
}
