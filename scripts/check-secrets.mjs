#!/usr/bin/env node
// Fails if anything that looks like a secret is tracked by git.
// Runs in CI (ci.yml) and as a pre-commit hook (see CONTRIBUTING.md).
//
// The app ships with the Supabase ANON key only. The service-role key must never be in the
// repo or the app bundle: it bypasses Row-Level Security.
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const files = execSync('git ls-files -z', { encoding: 'utf8' })
  .split('\0')
  .filter(Boolean)
  .filter((f) => !/\.(png|ico|icns|lock)$|package-lock\.json$/.test(f))
  // This file contains the patterns themselves.
  .filter((f) => f !== 'scripts/check-secrets.mjs');

// Files allowed to *mention* these words in prose / in this script.
// The publish script runs only in CI and reads the key from a GitHub secret.
const ALLOW_MENTIONS = new Set([
  'scripts/check-secrets.mjs',
  'scripts/publish-release-to-supabase.mjs',
  'eslint.config.js',
]);

const RULES = [
  { name: 'service_role mention in code/config', re: /service_role/i, mentionOnly: true },
  { name: 'Supabase secret key', re: /sb_secret_[A-Za-z0-9_-]{10,}/ },
  // A JWT whose payload says role=service_role (base64 of '"role":"service_role"' fragments).
  {
    name: 'JWT (possible Supabase key)',
    re: /eyJhbGciOi[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}/,
  },
  { name: 'Google OAuth client secret', re: /GOCSPX-[A-Za-z0-9_-]{20,}/ },
  { name: 'Google API key', re: /AIza[0-9A-Za-z_-]{35}/ },
  { name: 'GitHub token', re: /gh[pousr]_[A-Za-z0-9]{36,}/ },
  { name: 'Private key block', re: /-----BEGIN (RSA |EC |OPENSSH |ENCRYPTED )?PRIVATE KEY-----/ },
  { name: 'Tauri updater private key', re: /untrusted comment: rsign encrypted secret key/ },
  { name: 'AWS access key', re: /AKIA[0-9A-Z]{16}/ },
];

// Docs/markdown and SQL comments legitimately say "service_role" (to warn about it).
const isProse = (f) => /\.(md|sql|toml|yml|yaml)$/.test(f) || f.startsWith('docs/');

const problems = [];
for (const file of files) {
  let text;
  try {
    text = readFileSync(file, 'utf8');
  } catch {
    continue;
  }
  text.split('\n').forEach((line, i) => {
    for (const rule of RULES) {
      if (!rule.re.test(line)) continue;
      if (rule.mentionOnly && (ALLOW_MENTIONS.has(file) || isProse(file))) continue;
      problems.push(`${file}:${i + 1}  ${rule.name}`);
    }
  });
}

if (problems.length) {
  console.error('Possible secrets found. Remove them (and rotate the key if it was real):\n');
  for (const p of problems) console.error('  ' + p);
  console.error(
    '\nIf this is a false positive, adjust scripts/check-secrets.mjs in the same PR and explain why.',
  );
  process.exit(1);
}
console.log(`check-secrets: ${files.length} tracked files clean.`);
