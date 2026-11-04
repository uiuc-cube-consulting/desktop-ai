import { describe, expect, it } from 'vitest';
import type { Fetch } from '@/lib/http';
import { formatBytes, modelDownloadBytes, registryManifestUrl } from './modelSize';

const fakeFetch = (status: number, body: unknown) =>
  (async () => new Response(JSON.stringify(body), { status })) as unknown as Fetch;

describe('registryManifestUrl', () => {
  it('builds library and namespaced URLs', () => {
    expect(registryManifestUrl('qwen3:8b')).toBe(
      'https://registry.ollama.ai/v2/library/qwen3/manifests/8b',
    );
    expect(registryManifestUrl('nomic-embed-text')).toBe(
      'https://registry.ollama.ai/v2/library/nomic-embed-text/manifests/latest',
    );
    expect(registryManifestUrl('someone/model:q4')).toBe(
      'https://registry.ollama.ai/v2/someone/model/manifests/q4',
    );
  });
});

describe('modelDownloadBytes', () => {
  it('adds up config and layer sizes', async () => {
    const f = fakeFetch(200, { config: { size: 500 }, layers: [{ size: 1000 }, { size: 2500 }] });
    expect(await modelDownloadBytes('qwen3:8b', f)).toBe(4000);
  });

  it('returns null when the registry fails or knows nothing', async () => {
    expect(await modelDownloadBytes('qwen3:8b', fakeFetch(404, {}))).toBeNull();
    expect(await modelDownloadBytes('qwen3:8b', fakeFetch(200, {}))).toBeNull();
    const throws = (async () => {
      throw new Error('offline');
    }) as unknown as Fetch;
    expect(await modelDownloadBytes('qwen3:8b', throws)).toBeNull();
  });
});

describe('formatBytes', () => {
  it('formats GB and MB', () => {
    expect(formatBytes(5_234_000_000)).toBe('5.2 GB');
    expect(formatBytes(850_000_000)).toBe('850 MB');
  });
});
