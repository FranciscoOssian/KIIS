"use client";

import { useState, useEffect, useCallback } from "react";
import { useConfigContext, type ProviderStatus, type ProviderOverride } from "@/contexts/ConfigContext";

type EditableProvider = ProviderStatus;

type RemoteModelsResponse = {
  models: string[];
  source: string;
  remoteCount?: number;
  favoriteCount?: number;
  error?: string;
  note?: string;
};

export default function SettingsPanel() {
  const {
    providers,
    supportedNativeProviderIds,
    supportedCompatibilityValues,
    defaultProvider,
    defaultModel,
    saveConfig,
    loading,
  } = useConfigContext();

  const [draft, setDraft] = useState<EditableProvider[]>([]);
  const [draftDefaultProvider, setDraftDefaultProvider] = useState("");
  const [draftDefaultModel, setDraftDefaultModel] = useState("");
  const [dirty, setDirty] = useState(false);
  const [savedMsg, setSavedMsg] = useState("");
  const [remoteLoadingId, setRemoteLoadingId] = useState<string | null>(null);
  const [remoteFilter, setRemoteFilter] = useState<Record<string, string>>({});

  useEffect(() => {
    const id = setTimeout(() => {
      setDraft(providers.map((p) => ({ ...p, models: [...p.models], favoriteModels: [...(p.favoriteModels ?? [])] })));
      setDraftDefaultProvider(defaultProvider);
      setDraftDefaultModel(defaultModel);
      setDirty(false);
    }, 0);
    return () => clearTimeout(id);
  }, [providers, defaultProvider, defaultModel]);

  const updateProvider = useCallback(
    (id: string, patch: Partial<EditableProvider>) => {
      setDraft((prev) =>
        prev.map((p) => (p.id === id ? { ...p, ...patch } : p))
      );
      setDirty(true);
    },
    []
  );

  const addProvider = useCallback(() => {
    setDraft((prev) => [
      ...prev,
      {
        id: `new-provider-${Date.now()}`,
        label: "New Provider",
        apiKey: "",
        baseUrl: "",
        compatibility: "openai",
        models: [],
        favoriteModels: [],
        showOnlyFavoriteModels: false,
        hasApiKey: false,
        isNative: false,
        supported: true,
      },
    ]);
    setDirty(true);
  }, []);

  const removeProvider = useCallback((id: string) => {
    setDraft((prev) => prev.filter((p) => p.id !== id));
    setDirty(true);
  }, []);

  const toggleFavorite = useCallback((id: string, model: string) => {
    setDraft((prev) =>
      prev.map((p) => {
        if (p.id !== id) return p;
        const favs = p.favoriteModels ?? [];
        const exists = favs.includes(model);
        return {
          ...p,
          favoriteModels: exists
            ? favs.filter((m) => m !== model)
            : [...favs, model],
        };
      })
    );
    setDirty(true);
  }, []);

  const removeModel = useCallback((id: string, model: string) => {
    setDraft((prev) =>
      prev.map((p) => {
        if (p.id !== id) return p;
        return {
          ...p,
          models: p.models.filter((m) => m !== model),
          favoriteModels: (p.favoriteModels ?? []).filter((m) => m !== model),
        };
      })
    );
    setDirty(true);
  }, []);

  const fetchRemote = useCallback(async (id: string) => {
    setRemoteLoadingId(id);
    try {
      const res = await fetch(`/api/config/models?provider=${id}`);
      const data = (await res.json()) as RemoteModelsResponse;
      const remoteList = data.models ?? [];
      setDraft((prev) =>
        prev.map((p) => {
          if (p.id !== id) return p;
          const merged = Array.from(new Set([...p.models, ...remoteList]));
          return { ...p, models: merged };
        })
      );
      setDirty(true);
    } catch {
      // ignore fetch errors, models stay unchanged
    } finally {
      setRemoteLoadingId(null);
    }
  }, []);

  const handleSave = useCallback(() => {
    const overrides: Record<string, ProviderOverride> = {};
    draft.forEach((p) => {
      overrides[p.id] = {
        models: p.models,
        favoriteModels: p.favoriteModels ?? [],
        showOnlyFavoriteModels: p.showOnlyFavoriteModels,
      };
    });
    saveConfig(overrides);
    setDirty(false);
    setSavedMsg("Saved.");
    setTimeout(() => setSavedMsg(""), 2000);
  }, [draft, saveConfig]);

  if (loading) {
    return (
      <div className="p-4 text-xs text-neutral-400">Loading settings...</div>
    );
  }

  const unsupported = draft.filter((p) => !p.supported);

  const compatibilityOptions = supportedCompatibilityValues.length
    ? supportedCompatibilityValues
    : ["openai", "anthropic", "google", "mistral", "deepseek", "groq"];

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <div className="flex-1 overflow-y-auto p-3 space-y-4">
        <section className="space-y-2">
          <h3 className="text-xs font-semibold text-neutral-500 uppercase tracking-wide">
            Defaults (server base)
          </h3>
          <label className="block text-xs text-neutral-600 dark:text-neutral-400">
            Default provider
            <select
              value={draftDefaultProvider}
              onChange={(e) => {
                setDraftDefaultProvider(e.target.value);
                const p = draft.find((x) => x.id === e.target.value);
                if (p && p.models.length && !p.models.includes(draftDefaultModel)) {
                  setDraftDefaultModel(p.models[0]);
                }
                setDirty(true);
              }}
              className="mt-1 w-full border rounded-lg px-2 py-1.5 text-xs bg-white dark:bg-neutral-800"
            >
              <option value="">(none)</option>
              {draft.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label} ({p.id})
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs text-neutral-600 dark:text-neutral-400">
            Default model
            <input
              value={draftDefaultModel}
              onChange={(e) => {
                setDraftDefaultModel(e.target.value);
                setDirty(true);
              }}
              className="mt-1 w-full border rounded-lg px-2 py-1.5 text-xs bg-white dark:bg-neutral-800"
              placeholder="model id"
            />
          </label>
          <p className="text-[10px] text-neutral-400">
            These are the server-side defaults. Your in-app model selection (cached in browser) takes priority.
          </p>
        </section>

        {unsupported.length > 0 && (
          <div className="rounded-lg border border-amber-300 bg-amber-50 dark:bg-amber-950/30 p-2 text-xs text-amber-700 dark:text-amber-400 space-y-1">
            <p className="font-semibold">Unsupported providers (ignored):</p>
            {unsupported.map((p) => (
              <p key={p.id}>
                <strong>{p.id}</strong>: {p.warning}
              </p>
            ))}
          </div>
        )}

        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-neutral-500 uppercase tracking-wide">
              Providers
            </h3>
            <button
              onClick={addProvider}
              className="text-xs border border-dashed rounded px-2 py-1 hover:bg-neutral-100 dark:hover:bg-neutral-800"
            >
              + Add
            </button>
          </div>

          {draft.length === 0 && (
            <p className="text-xs text-neutral-400">No providers configured.</p>
          )}

          {draft.map((p) => {
            const favs = p.favoriteModels ?? [];
            return (
              <div
                key={p.id}
                className="rounded-lg border p-2 space-y-2 text-xs"
              >
                <div className="flex items-center gap-2">
                  <input
                    value={p.id}
                    onChange={(e) =>
                      updateProvider(p.id, { id: e.target.value })
                    }
                    className="flex-1 border rounded px-2 py-1 font-mono bg-white dark:bg-neutral-800"
                    placeholder="provider id"
                  />
                  <button
                    onClick={() => removeProvider(p.id)}
                    className="text-neutral-400 hover:text-red-500 px-1"
                    title="Remove provider"
                  >
                    ✕
                  </button>
                </div>

                <div className="flex flex-wrap gap-1 text-[10px]">
                  <span
                    className={`px-1.5 py-0.5 rounded ${p.isNative ? "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300" : "bg-neutral-100 text-neutral-500 dark:bg-neutral-800"}`}
                  >
                    {p.isNative ? "native SDK" : p.compatibility || "custom"}
                  </span>
                  <span
                    className={`px-1.5 py-0.5 rounded ${p.hasApiKey ? "bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-300" : "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300"}`}
                  >
                    {p.hasApiKey ? "key set" : "no key"}
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800">
                    {p.models.length} models
                  </span>
                  {!p.supported && (
                    <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300">
                      unsupported
                    </span>
                  )}
                </div>

                <input
                  value={p.label}
                  onChange={(e) =>
                    updateProvider(p.id, { label: e.target.value })
                  }
                  className="w-full border rounded px-2 py-1 bg-white dark:bg-neutral-800"
                  placeholder="Label"
                />

                <input
                  value={p.baseUrl}
                  onChange={(e) =>
                    updateProvider(p.id, { baseUrl: e.target.value })
                  }
                  className="w-full border rounded px-2 py-1 font-mono bg-white dark:bg-neutral-800"
                  placeholder="Base URL (e.g. https://api.deepseek.com)"
                />

                {supportedNativeProviderIds.includes(p.id) ? (
                  <p className="text-[10px] text-neutral-400">
                    Native SDK provider — compatibility auto-detected
                  </p>
                ) : (
                  <label className="block">
                    <span className="text-neutral-500">Compatibility</span>
                    <select
                      value={p.compatibility}
                      onChange={(e) =>
                        updateProvider(p.id, { compatibility: e.target.value })
                      }
                      className="mt-0.5 w-full border rounded px-2 py-1 text-xs bg-white dark:bg-neutral-800"
                    >
                      {compatibilityOptions.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                <label className="flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={p.showOnlyFavoriteModels}
                    onChange={(e) =>
                      updateProvider(p.id, {
                        showOnlyFavoriteModels: e.target.checked,
                      })
                    }
                  />
                  Show only favorite models in selector
                </label>

                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <p className="text-neutral-500">
                      Models ({p.models.length})
                    </p>
                    <button
                      onClick={() => fetchRemote(p.id)}
                      disabled={remoteLoadingId === p.id}
                      className="text-[10px] border rounded px-1.5 py-0.5 hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-50 ml-auto"
                    >
                      {remoteLoadingId === p.id
                        ? "Fetching..."
                        : "↻ Fetch"}
                    </button>
                  </div>

                  <input
                    value={remoteFilter[p.id] ?? ""}
                    onChange={(e) =>
                      setRemoteFilter((prev) => ({
                        ...prev,
                        [p.id]: e.target.value,
                      }))
                    }
                    className="w-full border rounded px-2 py-1 text-xs bg-white dark:bg-neutral-800"
                    placeholder="Search models..."
                  />

                  {p.models.length > 0 && (
                    <ul className="flex flex-wrap gap-1 max-h-40 overflow-y-auto">
                      {p.models
                        .filter((m) => {
                          const f = remoteFilter[p.id];
                          return !f || m.toLowerCase().includes(f.toLowerCase());
                        })
                        .map((m) => {
                          const isFav = favs.includes(m);
                          return (
                            <li
                              key={m}
                              className={`flex items-center gap-0.5 rounded px-1.5 py-0.5 ${
                                isFav
                                  ? "bg-blue-50 dark:bg-blue-950"
                                  : "bg-neutral-100 dark:bg-neutral-800"
                              }`}
                            >
                              <button
                                onClick={() => toggleFavorite(p.id, m)}
                                className="text-xs"
                                title={isFav ? "Remove from favorites" : "Add to favorites"}
                              >
                                {isFav ? "★" : "☆"}
                              </button>
                              <span className="font-mono">{m}</span>
                              <button
                                onClick={() => removeModel(p.id, m)}
                                className="text-neutral-400 hover:text-red-500"
                                title="Remove model"
                              >
                                ✕
                              </button>
                            </li>
                          );
                        })}
                    </ul>
                  )}
                  {p.models.length > 0 && (
                    <p className="text-[10px] text-neutral-400">
                      ☆ = not shown in dropdown | ★ = shown in dropdown (when &quot;Show only favorites&quot; is on)
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </section>
      </div>

      <div className="border-t p-2 flex items-center gap-2">
        <button
          onClick={handleSave}
          disabled={!dirty}
          className="flex-1 bg-blue-500 text-white rounded-lg px-3 py-2 text-xs font-medium hover:bg-blue-600 disabled:opacity-50"
        >
          Save config
        </button>
        {savedMsg && (
          <span className="text-xs text-green-600">{savedMsg}</span>
        )}
      </div>
    </div>
  );
}
