import { tool } from "ai";
import { z } from "zod";

export const rewebTool = tool({
  description: "Fetch a URL and return markdown content.",
  inputSchema: z.object({
    url: z.string().url().describe("URL to fetch"),
    target_language: z
      .string()
      .optional()
      .default("en")
      .describe("Language desired for the returned markdown"),
  }),
  execute: async ({ url, target_language }) => {
    const token = process.env.REWEB_API_TOKEN;
    if (!token) throw new Error("Missing REWEB_API_TOKEN env var");

    const response = await fetch(
      `${process.env.REWEB_URL || "http://localhost:8000"}/restruct`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ url, target_language }),
      }
    );
    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`ReWeb error: ${errorText}`);
    }
    return response.text();
  },
});
