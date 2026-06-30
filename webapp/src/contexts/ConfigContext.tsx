"use client";

import {
  createContext,
  useContext,
  useCallback,
  useEffect,
  useState,
  type ReactNode,
} from "react";

export type ProviderStatus = {
  id: string;
  label: string;
  apiKey: string;
  baseUrl: string;
  compatibility: string;
  models: string[];
  favoriteModels: string[];
  showOnlyFavoriteModels: boolean;
  hasApiKey: boolean;
  isNative: boolean;
  supported: boolean;
  warning?: string;
  modelMetadata?: Record<string, {
    maxTokens: number;
    contextWindow: number;
    inputCostPerToken?: number;
    outputCostPerToken?: number;
  }>;
};

export type ProviderOverride = {
  models: string[];
  favoriteModels: string[];
  showOnlyFavoriteModels: boolean;
};

type ConfigResponse = {
  defaultProvider: string;
  defaultModel: string;
  supportedNativeProviderIds: string[];
  supportedCompatibilityValues: string[];
  providers: ProviderStatus[];
};

type SelectedModel = {
  provider: string;
  model: string;
};

type ConfigContextValue = {
  providers: ProviderStatus[];
  supportedNativeProviderIds: string[];
  supportedCompatibilityValues: string[];
  defaultProvider: string;
  defaultModel: string;
  selected: SelectedModel;
  setSelected: (provider: string, model: string) => void;
  loading: boolean;
  refreshConfig: () => Promise<void>;
  saveConfig: (overrides: Record<string, ProviderOverride>) => void;
};

const ConfigContext = createContext<ConfigContextValue | null>(null);

const STORAGE_KEY = "kiis_selected_model";
const OVERRIDES_KEY = "kiis_provider_overrides";

export function ConfigProvider({ children }: { children: ReactNode }) {
  const [providers, setProviders] = useState<ProviderStatus[]>([]);
  const [supportedNativeProviderIds, setSupportedNativeProviderIds] = useState<
    string[]
  >([]);
  const [supportedCompatibilityValues, setSupportedCompatibilityValues] =
    useState<string[]>([]);
  const [defaultProvider, setDefaultProvider] = useState("");
  const [defaultModel, setDefaultModel] = useState("");
  const [selected, setSelectedState] = useState<SelectedModel>({
    provider: "",
    model: "",
  });
  const [loading, setLoading] = useState(true);

  const refreshConfig = useCallback(async () => {
    setLoading(true);
    const res = await fetch("/api/config");
    const data = (await res.json()) as ConfigResponse;

    setSupportedNativeProviderIds(data.supportedNativeProviderIds ?? []);
    setSupportedCompatibilityValues(data.supportedCompatibilityValues ?? []);
    setDefaultProvider(data.defaultProvider ?? "");
    setDefaultModel(data.defaultModel ?? "");

    const overrides = readProviderOverrides();
    const merged = (data.providers ?? []).map((p) => {
      const o = overrides?.[p.id];
      if (!o) return p;
      return {
        ...p,
        models: o.models ?? p.models,
        favoriteModels: o.favoriteModels ?? p.favoriteModels ?? [],
        showOnlyFavoriteModels:
          o.showOnlyFavoriteModels ?? p.showOnlyFavoriteModels,
      };
    });
    setProviders(merged);

    setSelectedState((prev) => {
      const stored = readStored();
      const fallback: SelectedModel = {
        provider: prev.provider || data.defaultProvider || "",
        model: prev.model || data.defaultModel || "",
      };
      const mergedSelection: SelectedModel = {
        provider: stored?.provider || fallback.provider,
        model: stored?.model || fallback.model,
      };

      const providerExists = merged.some(
        (p) => p.id === mergedSelection.provider && p.supported && p.hasApiKey
      );
      if (!providerExists && merged.length) {
        const first =
          merged.find((p) => p.supported && p.hasApiKey) ||
          merged.find((p) => p.supported) ||
          merged[0];
        mergedSelection.provider = first.id;
        mergedSelection.model = first.models[0] || data.defaultModel || "";
      } else {
        const provider = merged.find(
          (p) => p.id === mergedSelection.provider
        );
        if (
          provider &&
          !provider.models.includes(mergedSelection.model)
        ) {
          mergedSelection.model = provider.models[0] || mergedSelection.model;
        }
      }

      writeStored(mergedSelection);
      return mergedSelection;
    });

    setLoading(false);
  }, []);

  useEffect(() => {
    const id = setTimeout(() => {
      refreshConfig();
    }, 0);
    return () => clearTimeout(id);
  }, [refreshConfig]);

  const setSelected = useCallback(
    (provider: string, model: string) => {
      const next = { provider, model };
      writeStored(next);
      setSelectedState(next);
    },
    []
  );

  const saveConfig = useCallback(
    (overrides: Record<string, ProviderOverride>) => {
      writeProviderOverrides(overrides);
      setProviders((prev) =>
        prev.map((p) => {
          const o = overrides[p.id];
          if (!o) return p;
          return {
            ...p,
            models: o.models ?? p.models,
            favoriteModels: o.favoriteModels ?? p.favoriteModels ?? [],
            showOnlyFavoriteModels:
              o.showOnlyFavoriteModels ?? p.showOnlyFavoriteModels,
          };
        })
      );
    },
    []
  );

  return (
    <ConfigContext.Provider
      value={{
        providers,
        supportedNativeProviderIds,
        supportedCompatibilityValues,
        defaultProvider,
        defaultModel,
        selected,
        setSelected,
        loading,
        refreshConfig,
        saveConfig,
      }}
    >
      {children}
    </ConfigContext.Provider>
  );
}

function readStored(): SelectedModel | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SelectedModel>;
    if (parsed.provider && parsed.model) {
      return { provider: parsed.provider, model: parsed.model };
    }
  } catch {
    // ignore
  }
  return null;
}

function writeStored(value: SelectedModel) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
  } catch {
    // ignore
  }
}

function readProviderOverrides(): Record<string, ProviderOverride> | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(OVERRIDES_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as Record<string, ProviderOverride>;
  } catch {
    return null;
  }
}

function writeProviderOverrides(
  overrides: Record<string, ProviderOverride>
) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(OVERRIDES_KEY, JSON.stringify(overrides));
  } catch {
    // ignore
  }
}

export function useConfigContext() {
  const ctx = useContext(ConfigContext);
  if (!ctx)
    throw new Error("useConfigContext must be used within ConfigProvider");
  return ctx;
}
