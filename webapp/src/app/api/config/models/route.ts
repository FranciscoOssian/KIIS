import { NextRequest, NextResponse } from "next/server";
import { loadConfig } from "@/shared/config";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const providerId = searchParams.get("provider");

  if (!providerId) {
    return NextResponse.json(
      { error: "Missing 'provider' query parameter" },
      { status: 400 }
    );
  }

  const config = await loadConfig();
  const provider = config.providers.find((p) => p.id === providerId);

  if (!provider) {
    return NextResponse.json(
      { error: `Provider "${providerId}" not found in config` },
      { status: 404 }
    );
  }

  if (!provider.baseUrl) {
    return NextResponse.json({
      models: provider.models,
      source: "favorites",
      note: "Provider has no baseUrl; returning favorite models only.",
    });
  }

  try {
    const url = provider.baseUrl.replace(/\/$/, "") + "/models";
    const headers: Record<string, string> = {};
    if (provider.apiKey) {
      headers["Authorization"] = `Bearer ${provider.apiKey}`;
    }

    const res = await fetch(url, { headers });

    if (!res.ok) {
      const text = await res.text();
      return NextResponse.json(
        {
          models: provider.models,
          source: "favorites",
          error: `Failed to fetch models (${res.status}): ${text.slice(0, 200)}`,
        },
        { status: 200 }
      );
    }

    const data = await res.json();
    const remoteModels: string[] = Array.isArray(data?.data)
      ? data.data
          .map((m: { id?: string; name?: string }) => m.id || m.name)
          .filter((id: unknown): id is string => typeof id === "string")
      : Array.isArray(data?.models)
        ? data.models
            .map((m: { id?: string; name?: string }) => m.id || m.name)
            .filter((id: unknown): id is string => typeof id === "string")
        : [];

    const merged = Array.from(new Set([...provider.models, ...remoteModels]));

    return NextResponse.json({
      models: merged,
      source: "remote",
      remoteCount: remoteModels.length,
      favoriteCount: provider.models.length,
    });
  } catch (err) {
    return NextResponse.json(
      {
        models: provider.models,
        source: "favorites",
        error: err instanceof Error ? err.message : "Unknown error",
      },
      { status: 200 }
    );
  }
}