"use client";

import { useState } from "react";

export default function Home() {
  const [url, setUrl] = useState("");
  const [targetLanguage, setTargetLanguage] = useState("original");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url) return;

    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const res = await fetch("/api/ingest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url, target_language: targetLanguage }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Failed to fetch");
      }

      setResult(data);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-zinc-50 p-8 font-sans text-zinc-900 dark:bg-black dark:text-zinc-100">
      <main className="mx-auto max-w-4xl space-y-8">
        <div className="space-y-2">
          <h1 className="text-3xl font-bold tracking-tight">ReWeb API Test</h1>
          <p className="text-zinc-500 dark:text-zinc-400">
            Enter a URL to extract its structured markdown and metadata.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex gap-4">
          <input
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://example.com/article"
            required
            className="flex-[2] rounded-lg border border-zinc-300 bg-white px-4 py-2 text-base focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-zinc-700 dark:bg-zinc-900"
          />
          <input
            type="text"
            value={targetLanguage}
            onChange={(e) => setTargetLanguage(e.target.value)}
            placeholder="Target Language"
            className="flex-1 rounded-lg border border-zinc-300 bg-white px-4 py-2 text-base focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-zinc-700 dark:bg-zinc-900"
          />
          <button
            type="submit"
            disabled={loading}
            className="rounded-lg bg-blue-600 px-6 py-2 font-medium text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
          >
            {loading ? "Extracting..." : "Extract"}
          </button>
        </form>

        {error && (
          <div className="rounded-lg bg-red-50 p-4 text-red-600 dark:bg-red-950/50 dark:text-red-400">
            {error}
          </div>
        )}

        {result && (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950">
                <h3 className="mb-2 font-semibold text-zinc-500 text-sm uppercase tracking-wider">Title</h3>
                <p className="font-medium">{result.document?.title || <span className="text-zinc-400 italic">None</span>}</p>
              </div>
              <div className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950">
                <h3 className="mb-2 font-semibold text-zinc-500 text-sm uppercase tracking-wider">Cached</h3>
                <p className="font-medium">{result.cached ? "Yes (Loaded from DB)" : "No (Processed by LLM)"}</p>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950">
                <h3 className="mb-2 font-semibold text-zinc-500 text-xs uppercase tracking-wider">Language</h3>
                <p className="text-sm font-medium">{result.document?.language || <span className="text-zinc-400 italic">None</span>}</p>
              </div>
              <div className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950">
                <h3 className="mb-2 font-semibold text-zinc-500 text-xs uppercase tracking-wider">Type</h3>
                <p className="text-sm font-medium">{result.document?.document_type || <span className="text-zinc-400 italic">None</span>}</p>
              </div>
              <div className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950">
                <h3 className="mb-2 font-semibold text-zinc-500 text-xs uppercase tracking-wider">Published</h3>
                <p className="text-sm font-medium">{result.document?.published_at || <span className="text-zinc-400 italic">None</span>}</p>
              </div>
              <div className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950">
                <h3 className="mb-2 font-semibold text-zinc-500 text-xs uppercase tracking-wider">Author</h3>
                <p className="text-sm font-medium">{result.document?.metadata?.author || <span className="text-zinc-400 italic">None</span>}</p>
              </div>
            </div>

            <div className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950">
              <h3 className="mb-2 font-semibold text-zinc-500 text-sm uppercase tracking-wider">Summary</h3>
              <p className="leading-relaxed text-sm">{result.document?.summary || <span className="text-zinc-400 italic">None</span>}</p>
            </div>

            <div className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950">
              <h3 className="mb-4 font-semibold text-zinc-500 text-sm uppercase tracking-wider">Extracted Markdown</h3>
              <div className="max-h-[600px] overflow-y-auto rounded bg-zinc-100 p-4 font-mono text-sm dark:bg-zinc-900">
                <pre className="whitespace-pre-wrap">{result.document?.markdown}</pre>
              </div>
            </div>
            
            <div className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950">
              <h3 className="mb-4 font-semibold text-zinc-500 text-sm uppercase tracking-wider">Raw JSON Response</h3>
              <div className="max-h-[400px] overflow-y-auto rounded bg-zinc-100 p-4 font-mono text-sm dark:bg-zinc-900">
                <pre className="whitespace-pre-wrap">{JSON.stringify(result, null, 2)}</pre>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
