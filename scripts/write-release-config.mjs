#!/usr/bin/env node
// CI only (release.yml). Writes src-tauri/tauri.release.conf.json, which is merged over
// tauri.conf.json at build time to turn on signed updater artifacts and point the updater
// at the public Supabase Storage bucket. Keeps real URLs/keys out of the committed config.
//
// APP_ENV=staging also gives the app its staging name and bundle identifier (from
// src-tauri/env/staging.json), so it installs next to production instead of replacing it.
import { readFileSync, writeFileSync } from 'node:fs';

const { SUPABASE_URL, TAURI_UPDATER_PUBKEY, APP_ENV = 'production' } = process.env;
if (!SUPABASE_URL || !TAURI_UPDATER_PUBKEY) {
  console.error('SUPABASE_URL and TAURI_UPDATER_PUBKEY must be set (GitHub secrets/vars).');
  process.exit(1);
}
if (APP_ENV !== 'staging' && APP_ENV !== 'production') {
  console.error(`APP_ENV must be staging or production, got "${APP_ENV}".`);
  process.exit(1);
}

const identity = {};
if (APP_ENV === 'staging') {
  // Everything except the local dev/build commands (CI gets its env from secrets, not .env.staging).
  const { build: _local, ...rest } = JSON.parse(readFileSync('src-tauri/env/staging.json', 'utf8'));
  Object.assign(identity, rest);
}

const config = {
  ...identity,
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
console.log(`Wrote src-tauri/tauri.release.conf.json (${APP_ENV})`);
