import { createDeepSeek } from "@ai-sdk/deepseek";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { type LanguageModel } from "ai";

type ProviderConfig = {
  id: string;
  label: string;
  model: () => LanguageModel;
};

const providers: Record<string, ProviderConfig> = {
  deepseek: {
    id: "deepseek",
    label: "DeepSeek",
    model: () => {
      const ds = createDeepSeek({ apiKey: process.env.DEEPSEEK_API_KEY });
      return ds(process.env.DEEPSEEK_MODEL || "deepseek-chat");
    },
  },
  qwen: {
    id: "qwen",
    label: "Alibaba Cloud Qwen",
    model: () => {
      const qwen = createOpenAICompatible({
        name: "qwen",
        apiKey: process.env.QWEN_API_KEY,
        baseURL: process.env.QWEN_API_BASE_URL ?? "https://api.qwen.example.com",
      });
      return qwen(process.env.QWEN_MODEL || "qwen-max");
    },
  },
  nvidia: {
    id: "nvidia",
    label: "NVIDIA NIM",
    model: () => {
      const nim = createOpenAICompatible({
        name: "nvidia",
        apiKey: process.env.NVIDIA_API_KEY,
        baseURL: process.env.NVIDIA_API_BASE_URL ?? "https://api.nvidia.example.com",
      });
      return nim(process.env.NVIDIA_MODEL || "meta/llama-3.1-8b-instruct");
    },
  },
};

export function getModel(providerId?: string): LanguageModel {
  const id = providerId || process.env.DEFAULT_LLM_PROVIDER || "deepseek";
  const provider = providers[id];
  if (!provider) throw new Error(`Unknown provider: ${id}`);
  return provider.model();
}
