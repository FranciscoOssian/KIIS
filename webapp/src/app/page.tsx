"use client";

import { Suggestions, Suggestion } from "@/components/ai-elements/suggestion";
import { MessageSquare } from "lucide-react";
import { useChatContext } from "@/contexts/ChatContext";
import { useState } from "react";

const STARTER_SUGGESTIONS = [
  "Show me my portfolio overview",
  "Search for news about my holdings",
  "Analyze my investment thesis on AAPL",
];

import { Button } from "@/components/ui/button";

export default function Page() {
  return (
    <div className="flex-1 flex flex-col items-center justify-center text-muted-foreground text-sm p-8">
      <MessageSquare className="size-12 mb-4" />
      <h1 className="text-xl font-medium mb-2">Welcome to KIIS</h1>
      <p className="text-center max-w-md mb-6">
        Your intelligent investment system. Select or create a conversation to
        begin.
      </p>
      <Button
        variant="default"
        className="px-6 py-3"
        onClick={() => {
          window.location.href = "/chats/new";
        }}
      >
        Start New Conversation
      </Button>
    </div>
  );
}
