import { promises as fs } from "fs";
import path from "path";

export type ProviderConfig = {
  id: string;
  label: string;
  apiKey: string;
  baseUrl: string;
  compatibility: string;
  models: string[];
  favoriteModels: string[];
  showOnlyFavoriteModels: boolean;
  modelMetadata?: Record<string, {
    maxTokens: number;
    contextWindow: number;
    inputCostPerToken?: number;
    outputCostPerToken?: number;
  }>;
};

export type KIISConfig = {
  defaultProvider: string;
  defaultModel: string;
  providers: ProviderConfig[];
};

const CONFIG_PATH = path.join(process.cwd(), "configs.json");
const EXAMPLE_PATH = path.join(process.cwd(), "configs.example.json");

const DEFAULT_CONFIG: KIISConfig = {
  defaultProvider: "",
  defaultModel: "",
  providers: [],
};

async function readJson(filePath: string): Promise<KIISConfig | null> {
  try {
    const raw = await fs.readFile(filePath, "utf-8");
    return JSON.parse(raw) as KIISConfig;
  } catch {
    return null;
  }
}

export async function loadConfig(): Promise<KIISConfig> {
  const config = (await readJson(CONFIG_PATH)) ?? (await readJson(EXAMPLE_PATH));
  return config ?? DEFAULT_CONFIG;
}
