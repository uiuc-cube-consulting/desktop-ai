#!/usr/bin/env node
// CI only (release.yml). The GitHub repo is private, so the in-app updater can't download
// GitHub release assets without a token. Instead we mirror the signed update bundles and a
// rewritten latest.json into the PUBLIC Supabase Storage bucket `app-releases`.
//
// Usage: node scripts/publish-release-to-supabase.mjs <dir-with-release-assets>
// Env:   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY (GitHub secret; used only here, in CI)
//
// It also publishes the first-install files (macOS .dmg, Windows setup .exe) under stable
// names in download/, which docs/INSTALL.md links to. See release-downloads.mjs.
//
// Order matters: bundles first, latest.json last, so no client ever sees a manifest that
// points at a file that isn't uploaded yet.
import { readFileSync, readdirSync } from 'node:fs';
import { basename, join } from 'node:path';
import { pickDownloads } from './release-downloads.mjs';

const dir = process.argv[2];
const url = process.env.SUPABASE_URL?.replace(/\/$/, '');
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!dir || !url || !key) {
  console.error(
    'usage: publish-release-to-supabase.mjs <assets-dir>  (needs SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY)',
  );
  process.exit(1);
}

const BUCKET = 'app-releases';
const manifest = JSON.parse(readFileSync(join(dir, 'latest.json'), 'utf8'));
const version = String(manifest.version).replace(/^v/, '');
const publicBase = `${url}/storage/v1/object/public/${BUCKET}`;

async function upload(path, body, contentType) {
  const res = await fetch(`${url}/storage/v1/object/${BUCKET}/${path}`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${key}`,
      apikey: key,
      'content-type': contentType,
      'x-upsert': 'true',
      // latest.json and download/* are replaced every release; versioned files never change.
      'cache-control':
        path === 'latest.json' || path.startsWith('download/') ? 'max-age=60' : 'max-age=31536000',
    },
    body,
  });
  if (!res.ok) throw new Error(`Upload ${path} failed: ${res.status} ${await res.text()}`);
  console.log(`uploaded ${path}`);
}

const files = new Set(readdirSync(dir));

// First-install downloads. Checked before uploading anything, so a release missing an
// installer fails here instead of half-publishing.
const downloads = pickDownloads([...files]);
for (const { file, name } of downloads) {
  const body = readFileSync(join(dir, file));
  await upload(`v${version}/${file}`, body, 'application/octet-stream');
  await upload(`download/${name}`, body, 'application/octet-stream');
}

for (const [platform, entry] of Object.entries(manifest.platforms ?? {})) {
  const file = decodeURIComponent(basename(new URL(entry.url).pathname));
  if (!files.has(file))
    throw new Error(`latest.json references ${file} (${platform}) but it isn't in ${dir}`);
  const dest = `v${version}/${file}`;
  await upload(dest, readFileSync(join(dir, file)), 'application/octet-stream');
  entry.url = `${publicBase}/${dest.split('/').map(encodeURIComponent).join('/')}`;
}
await upload('latest.json', JSON.stringify(manifest, null, 2), 'application/json');
console.log(`Published v${version}. Updater endpoint: ${publicBase}/latest.json`);
for (const { name } of downloads) console.log(`Download: ${publicBase}/download/${name}`);
