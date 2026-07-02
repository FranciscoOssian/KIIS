import { createOpenAI } from "@ai-sdk/openai";
import { createAnthropic } from "@ai-sdk/anthropic";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createMistral } from "@ai-sdk/mistral";
import { createCohere } from "@ai-sdk/cohere";
import { createXai } from "@ai-sdk/xai";
import { createDeepSeek } from "@ai-sdk/deepseek";
import { createGroq } from "@ai-sdk/groq";
import { createTogetherAI } from "@ai-sdk/togetherai";
import { createFireworks } from "@ai-sdk/fireworks";
import { createDeepInfra } from "@ai-sdk/deepinfra";
import { createCerebras } from "@ai-sdk/cerebras";
import { createPerplexity } from "@ai-sdk/perplexity";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { type LanguageModel } from "ai";
import { loadConfig, type ProviderConfig } from "@/shared/config";

type ProviderInstance = (modelId: string) => LanguageModel;
type NativeFactory = (apiKey: string, baseURL?: string) => ProviderInstance;

const nativeFactories: Record<string, NativeFactory> = {
  openai: (apiKey, baseURL) => createOpenAI({ apiKey, baseURL }),
  anthropic: (apiKey, baseURL) => createAnthropic({ apiKey, baseURL }),
  google: (apiKey, baseURL) => createGoogleGenerativeAI({ apiKey, baseURL }),
  mistral: (apiKey, baseURL) => createMistral({ apiKey, baseURL }),
  cohere: (apiKey, baseURL) => createCohere({ apiKey, baseURL }),
  xai: (apiKey, baseURL) => createXai({ apiKey, baseURL }),
  deepseek: (apiKey, baseURL) => createDeepSeek({ apiKey, baseURL }),
  groq: (apiKey, baseURL) => createGroq({ apiKey, baseURL }),
  togetherai: (apiKey, baseURL) => createTogetherAI({ apiKey, baseURL }),
  fireworks: (apiKey, baseURL) => createFireworks({ apiKey, baseURL }),
  deepinfra: (apiKey, baseURL) => createDeepInfra({ apiKey, baseURL }),
  cerebras: (apiKey, baseURL) => createCerebras({ apiKey, baseURL }),
  perplexity: (apiKey, baseURL) => createPerplexity({ apiKey, baseURL }),
};

const compatibilityToFactory: Record<string, NativeFactory> = {
  openai: (apiKey, baseURL) => createOpenAI({ apiKey, baseURL }),
  anthropic: (apiKey, baseURL) => createAnthropic({ apiKey, baseURL }),
  google: (apiKey, baseURL) => createGoogleGenerativeAI({ apiKey, baseURL }),
  mistral: (apiKey, baseURL) => createMistral({ apiKey, baseURL }),
  deepseek: (apiKey, baseURL) => createDeepSeek({ apiKey, baseURL }),
  groq: (apiKey, baseURL) => createGroq({ apiKey, baseURL }),
};

export const supportedNativeProviderIds = Object.keys(nativeFactories);
export const supportedCompatibilityValues = Object.keys(compatibilityToFactory);

export function isNativeProvider(id: string): boolean {
  return id in nativeFactories;
}

function buildInstance(provider: ProviderConfig): ProviderInstance {
  const { apiKey, baseUrl, id, compatibility } = provider;

  if (!apiKey && id !== "ollama") {
    throw new Error(`Provider "${id}" has no API key configured`);
  }

  if (isNativeProvider(id)) {
    return nativeFactories[id](apiKey, baseUrl || undefined);
  }

  if (compatibilityToFactory[compatibility]) {
    return compatibilityToFactory[compatibility](apiKey, baseUrl || undefined);
  }

  if (!baseUrl) {
    throw new Error(
      `Provider "${id}" is not native and has no baseUrl`
    );
  }

  const compat = createOpenAICompatible({
    name: id,
    apiKey: apiKey || "unused",
    baseURL: baseUrl,
  });
  return (modelId: string) => compat(modelId);
}

export async function getModel(
  providerId?: string,
  modelId?: string
): Promise<LanguageModel> {
  const config = await loadConfig();

  const resolvedProviderId = providerId || config.defaultProvider;
  const resolvedModelId = modelId || config.defaultModel;

  if (!resolvedProviderId) {
    throw new Error("No provider specified and no defaultProvider configured");
  }

  const provider = config.providers.find((p) => p.id === resolvedProviderId);

  if (!provider) {
    throw new Error(`Provider "${resolvedProviderId}" not found in config`);
  }

  if (!resolvedModelId) {
    throw new Error(
      `No model specified and no defaultModel configured for provider "${resolvedProviderId}"`
    );
  }

  const instance = buildInstance(provider);
  return instance(resolvedModelId);
}