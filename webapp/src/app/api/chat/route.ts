import { NextResponse } from "next/server";
import OpenAI from "openai";

type Message = {
  role: "user" | "assistant";
  content: string;
};

function getClient() {
  return new OpenAI({
    apiKey: process.env.NEXT_PUBLIC_DEEPSEEK_API_KEY,
    baseURL: "https://api.deepseek.com",
  });
}

const REWEB_URL = "http://localhost:8000";

async function callReweb(url: string, targetLanguage: string) {
  const response = await fetch(`${REWEB_URL}/restruct`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.REWEB_API_TOKEN}`,
    },
    body: JSON.stringify({ url, target_language: targetLanguage }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`ReWeb error: ${errorText}`);
  }

  return response.text();
}

export async function POST(request: Request) {
  try {
    const { messages } = (await request.json()) as { messages: Message[] };

    const client = getClient();

    const firstResponse = await client.chat.completions.create({
      model: "deepseek-v4-flash",
      messages,
      tools: [
        {
          type: "function",
          function: {
            name: "reweb",
            description: "Fetch a url and return markdown content.",
            parameters: {
              type: "object",
              properties: {
                url: {
                  type: "string",
                  description: "URL to fetch",
                },
                target_language: {
                  type: "string",
                  description: "Language desired for the returned markdown",
                },
              },
              required: ["url"],
            },
          },
        },
      ],
    });

    const assistantMessage = firstResponse.choices[0].message;

    if (assistantMessage.tool_calls?.length) {
      const toolCall = assistantMessage.tool_calls[0];

      if (!toolCall || toolCall.type !== "function") {
        return NextResponse.json({
          content: assistantMessage.content ?? "No response",
        });
      }

      if (toolCall.function.name === "reweb") {
        const args = JSON.parse(toolCall.function.arguments);
        const rewebData = await callReweb(
          args.url,
          args.target_language ?? "en"
        );

        const secondResponse = await client.chat.completions.create({
          model: "deepseek-chat",
          messages: [
            ...messages,
            {
              role: "assistant",
              content: null,
              tool_calls: assistantMessage.tool_calls,
            },
            {
              role: "tool",
              tool_call_id: toolCall.id,
              content: rewebData,
            },
          ],
        });

        return NextResponse.json({
          content: secondResponse.choices[0].message.content ?? "No response",
        });
      }
    }

    return NextResponse.json({
      content: assistantMessage.content ?? "No response",
    });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
