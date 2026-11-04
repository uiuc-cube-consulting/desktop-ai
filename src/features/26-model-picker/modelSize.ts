// #16 gotcha: don't pull a large model without asking. Before downloading a model the user
// picked, we look up its size in the Ollama registry so the confirm dialog can say "~5.2 GB".
// Only the model name is sent; if the lookup fails we still ask, just without a size.
import { appFetch, type Fetch } from '@/lib/http';

const REGISTRY = 'https://registry.ollama.ai/v2';

/** `qwen3:8b` → .../library/qwen3/manifests/8b; `user/model` → .../user/model/manifests/latest */
export function registryManifestUrl(model: string): string {
  const [name = model, tag = 'latest'] = model.split(':');
  const repo = name.includes('/') ? name : `library/${name}`;
  return `${REGISTRY}/${repo}/manifests/${tag}`;
}

/** Total download size in bytes, or null if the registry can't be reached or doesn't know it. */
export async function modelDownloadBytes(
  model: string,
  fetchFn: Fetch = appFetch(),
): Promise<number | null> {
  try {
    const res = await fetchFn(registryManifestUrl(model), {
      headers: { accept: 'application/vnd.docker.distribution.manifest.v2+json' },
    });
    if (!res.ok) return null;
    const manifest = (await res.json()) as {
      config?: { size?: number };
      layers?: { size?: number }[];
    };
    const total =
      (manifest.config?.size ?? 0) +
      (manifest.layers ?? []).reduce((sum, layer) => sum + (layer.size ?? 0), 0);
    return total > 0 ? total : null;
  } catch {
    return null;
  }
}

/** 5_234_000_000 → "5.2 GB"; 850_000_000 → "850 MB". */
export function formatBytes(bytes: number): string {
  if (bytes >= 1e9) return `${(bytes / 1e9).toFixed(1)} GB`;
  return `${Math.max(1, Math.round(bytes / 1e6))} MB`;
}
