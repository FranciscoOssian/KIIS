import ollama, { Ollama } from "ollama";

const DEFAULT_BASE_URL = "http://localhost:11434";

const configured: Ollama =
  process.env.OLLAMA_BASE_URL &&
  process.env.OLLAMA_BASE_URL !== DEFAULT_BASE_URL
    ? new Ollama({ host: process.env.OLLAMA_BASE_URL })
    : ollama;

const globalForOllama = globalThis as unknown as {
  ollamaClient: Ollama | undefined;
};

export const ollamaClient = globalForOllama.ollamaClient ?? configured;

if (process.env.NODE_ENV !== "production") {
  globalForOllama.ollamaClient = ollamaClient;
}

export type { Ollama };
