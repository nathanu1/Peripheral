// Downloads the pinned detector weights into apps/web/public/models so the app can serve
// them itself (used by the browser tests and the hosted build). Each file is checked
// against the SHA-256 pinned in apps/web/src/perception/models.ts.
//
//   node scripts/models.mjs            every model
//   node scripts/models.mjs dfine-n    only the named ones
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const source = readFileSync(join(root, 'apps/web/src/perception/models.ts'), 'utf8');
const out = join(root, 'apps/web/public/models');
const wanted = process.argv.slice(2);

const specs = [
  ...source.matchAll(
    /id: '([^']+)',[\s\S]*?file: '([^']+)',[\s\S]*?url: '([^']+)',[\s\S]*?sha256: '([0-9a-f]{64})'/g,
  ),
].map(([, id, file, url, sha256]) => ({ id, file, url, sha256 }));
if (!specs.length) throw new Error('No models found in models.ts');

const digest = (buffer) => createHash('sha256').update(buffer).digest('hex');
mkdirSync(out, { recursive: true });

for (const spec of specs) {
  if (wanted.length && !wanted.includes(spec.id)) continue;
  const path = join(out, spec.file);
  if (existsSync(path) && digest(readFileSync(path)) === spec.sha256) {
    console.log(`${spec.id}: already present`);
    continue;
  }
  const response = await fetch(spec.url);
  if (!response.ok) throw new Error(`${spec.id}: HTTP ${response.status}`);
  const buffer = Buffer.from(await response.arrayBuffer());
  if (digest(buffer) !== spec.sha256) throw new Error(`${spec.id}: integrity check failed`);
  writeFileSync(path, buffer);
  console.log(`${spec.id}: downloaded ${(buffer.length / 1e6).toFixed(1)} MB`);
}
