// Helpers for faking HTTP in tests.

/** A Response whose body streams the given NDJSON objects, one per chunk. */
export function ndjsonResponse(objects: unknown[], splitAt?: number): Response {
  const text = objects.map((o) => JSON.stringify(o)).join('\n') + '\n';
  // Optionally split mid-line to prove the parser buffers partial lines.
  const parts = splitAt ? [text.slice(0, splitAt), text.slice(splitAt)] : [text];
  const enc = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const p of parts) controller.enqueue(enc.encode(p));
      controller.close();
    },
  });
  return new Response(body, { status: 200 });
}

export function jsonResponse(obj: unknown, status = 200): Response {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

type Handler = (url: string, init?: RequestInit) => Response | Promise<Response>;

/** Route fake requests by URL substring. Records calls for assertions. */
export function fakeFetch(routes: Record<string, Handler>) {
  const calls: { url: string; init?: RequestInit }[] = [];
  const fn = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = String(input);
    calls.push({ url, init });
    const key = Object.keys(routes).find((k) => url.includes(k));
    if (!key) throw new Error(`No fake route for ${url}`);
    return routes[key]!(url, init);
  };
  return Object.assign(fn as typeof fetch, { calls });
}
