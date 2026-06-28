import { NextResponse } from "next/server";
import {
  loadConfig,
  type ProviderConfig,
} from "@/lib/config";
import {
  isNativeProvider,
  supportedNativeProviderIds,
  supportedCompatibilityValues,
} from "@/lib/llm/providers";

export type ProviderStatus = ProviderConfig & {
  hasApiKey: boolean;
  isNative: boolean;
  supported: boolean;
  warning?: string;
};

export type ConfigResponse = {
  defaultProvider: string;
  defaultModel: string;
  supportedNativeProviderIds: string[];
  supportedCompatibilityValues: string[];
  providers: ProviderStatus[];
};

function buildStatus(providers: ProviderConfig[]): ProviderStatus[] {
  return providers.map((p) => {
    const isNative = isNativeProvider(p.id);
    const hasApiKey = !!p.apiKey;
    let supported = true;
    let warning: string | undefined;

    if (!isNative && !p.baseUrl && !p.compatibility) {
      supported = false;
      warning = `Provider "${p.id}" has no baseUrl and no compatibility set. It will be ignored.`;
    } else if (!hasApiKey && p.id !== "ollama") {
      warning = `Provider "${p.id}" has no API key configured.`;
    }

    return {
      ...p,
      hasApiKey,
      isNative,
      supported,
      warning,
    };
  });
}

export async function GET() {
  const config = await loadConfig();
  const providers = buildStatus(config.providers);

  const response: ConfigResponse = {
    defaultProvider: config.defaultProvider,
    defaultModel: config.defaultModel,
    supportedNativeProviderIds,
    supportedCompatibilityValues,
    providers,
  };

  return NextResponse.json(response);
}
