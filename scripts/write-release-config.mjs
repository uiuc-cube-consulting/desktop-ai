#!/usr/bin/env node
// CI only (release.yml). Writes src-tauri/tauri.release.conf.json, which is merged over
// tauri.conf.json at build time to turn on signed updater artifacts and point the updater
// at the public Supabase Storage bucket. Keeps real URLs/keys out of the committed config.
import { writeFileSync } from 'node:fs';

const { SUPABASE_URL, TAURI_UPDATER_PUBKEY } = process.env;
if (!SUPABASE_URL || !TAURI_UPDATER_PUBKEY) {
  console.error('SUPABASE_URL and TAURI_UPDATER_PUBKEY must be set (GitHub secrets/vars).');
  process.exit(1);
}

const config = {
  bundle: { createUpdaterArtifacts: true },
  plugins: {
    updater: {
      pubkey: TAURI_UPDATER_PUBKEY,
      endpoints: [
        `${SUPABASE_URL.replace(/\/$/, '')}/storage/v1/object/public/app-releases/latest.json`,
      ],
    },
  },
};
writeFileSync('src-tauri/tauri.release.conf.json', JSON.stringify(config, null, 2));
console.log('Wrote src-tauri/tauri.release.conf.json');
