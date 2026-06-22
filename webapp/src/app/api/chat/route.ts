import { convertToModelMessages, streamText, stepCountIs, type UIMessage } from "ai";
import { getModel } from "@/lib/llm/providers";
import { rewebTool } from "@/lib/llm/tools/reweb";
import { searchTool } from '@/lib/llm/tools/webSearch'

export const maxDuration = 30;

export async function POST(req: Request) {
  const { messages } = (await req.json()) as { messages: UIMessage[] };

  const result = streamText({
    model: getModel(),
    messages: await convertToModelMessages(messages),
    tools: { reweb: rewebTool, webSearch: searchTool },
    stopWhen: stepCountIs(5),
  });

  return result.toUIMessageStreamResponse();
}
