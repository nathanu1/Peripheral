import type { ModelSpec } from './models';

const CACHE = 'peripheral-models-v1';

async function sha256(buffer: ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', buffer);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function download(url: string, total: number, onProgress: (fraction: number) => void) {
  const response = await fetch(url);
  // A static host answers a missing file with its HTML fallback page, so check the type too.
  if (!response.ok || response.headers.get('content-type')?.includes('text/html')) {
    throw new Error(`HTTP ${response.status}`);
  }
  if (!response.body) return response.arrayBuffer();
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let received = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    received += value.length;
    onProgress(Math.min(received / total, 1));
  }
  const bytes = new Uint8Array(received);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  return bytes.buffer;
}

/**
 * Returns verified model weights: from the cache, else from this site, else from the pinned
 * upstream URL. Anything whose hash does not match the pin is refused.
 */
export async function fetchModel(
  spec: ModelSpec,
  localBase: string,
  onProgress: (fraction: number) => void,
): Promise<ArrayBuffer> {
  const key = `https://models.peripheral.invalid/${spec.sha256}`;
  const cache = 'caches' in self ? await caches.open(CACHE).catch(() => null) : null;
  const hit = await cache?.match(key);
  if (hit) {
    const buffer = await hit.arrayBuffer();
    if ((await sha256(buffer)) === spec.sha256) {
      onProgress(1);
      return buffer;
    }
    await cache?.delete(key);
  }

  let lastError: unknown = new Error('No source');
  for (const url of [`${localBase}models/${spec.file}`, spec.url]) {
    try {
      const buffer = await download(url, spec.bytes, onProgress);
      if ((await sha256(buffer)) !== spec.sha256)
        throw new Error('Model failed its integrity check');
      await cache?.put(key, new Response(buffer.slice(0))).catch(() => undefined);
      return buffer;
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError;
}
