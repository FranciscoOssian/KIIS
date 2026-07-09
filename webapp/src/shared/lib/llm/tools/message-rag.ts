import { tool } from "ai";
import { z } from "zod";
import { findRelevantHistory } from "@/modules/chats/application";

export function createMessageRagTool(chatId: string) {
  return tool({
    description:
      "Search through conversation message history using semantic search. Use this when you need to find specific information from earlier in the conversation that may not be in your immediate context window.",
    inputSchema: z.object({
      query: z
        .string()
        .describe(
          "Search query to find relevant messages from conversation history. Be specific about what information you're looking for."
        ),
    }),

    execute: async ({ query }) => {
      try {
        const recentMessages = await findRelevantHistory(query, chatId, []);
        
        if (recentMessages.length === 0) {
          return "No relevant messages found in conversation history for this query.";
        }

        let result = `Found ${recentMessages.length} relevant message(s):\n\n`;
        for (const msg of recentMessages) {
          result += `[${msg.role}]: ${msg.content}\n---\n`;
        }

        return result.trim();
      } catch (error) {
        return `Error searching message history: ${error instanceof Error ? error.message : 'Unknown error'}`;
      }
    },
  });
}