import { tool } from "ai";
import { z } from "zod";

import { SearxResponse } from '@/shared/types';

function cleanText(text: string): string {
  return text
    .replace(/há \d+ (dias|horas|minutos) ·/i, "")
    .replace(/\s+/g, " ")
    .trim();
}

function searxToCompactMarkdown(
  data: SearxResponse,
  opts?: { maxResults?: number }
): string {
  const maxResults = opts?.maxResults ?? 8;
  const results = (data.results ?? []).slice(0, maxResults);

  let md = `query: ${data.query ?? "unknown"}\n`;

  for (let i = 0; i < results.length; i++) {
    const r = results[i];

    const title = (r.title ?? "Untitled").trim();
    const url = r.url?.trim() ?? "";
    const content = r.content ? cleanText(r.content) : "";

    md += `\n${i + 1}. ${title}\n`;
    md += `${url}\n`;

    if (content) {
      const clipped =
        content.length > 180
          ? content.slice(0, 180) + "..."
          : content;

      md += `${clipped}\n`;
    }
  }

  return md.trim();
}

export const searchTool = tool({
  description:
    "Search the web and return markdown results with titles, URLs, and snippets.",
  inputSchema: z.object({
    query: z
      .string()
      .describe(
        "Search query"
      ),
  }),

  execute: async ({ query }) => {
    const searXngUrl = process.env.SEARXNG_URL || 'http://localhost:8081';
    const response = await fetch(`${searXngUrl}/search`, {
      method: 'POST',
      headers: {
         "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        q: query,
        format: "json",
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Web search failed: ${errorText}`);
    }

    const json = await response.json();
    const markdown = searxToCompactMarkdown(json);

    return markdown;
  },
});