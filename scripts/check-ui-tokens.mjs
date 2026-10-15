#!/usr/bin/env node
// Fails if UI code uses raw colors instead of design tokens.
// Runs as part of `npm run lint` (so in CI too). See docs/UI_GUIDELINES.md.
//
// Allowed: colors in src/styles/tokens.css (the one place they're defined).
// Flagged everywhere else in src/:
//   - hex colors (#fff, #dfae3e, #dfae3e80)
//   - rgb()/rgba()/hsl()/hsla()/oklch() color functions
//   - Tailwind arbitrary colors like bg-[#123456] (caught by the hex rule)
//   - Tailwind's default palette (bg-slate-100, text-red-600, …). It's switched off in
//     tokens.css anyway, so these would silently do nothing.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SRC = join(ROOT, 'src');
const ALLOWED = new Set(['src/styles/tokens.css']);
const EXT = /\.(tsx?|css)$/;

const PALETTE =
  'slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose';
const RULES = [
  {
    name: 'raw hex color',
    re: /(?<![\w&/-])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b/g,
  },
  { name: 'raw color function', re: /\b(?:rgba?|hsla?|oklch|oklab|lab|lch)\(/g },
  {
    name: 'Tailwind default palette class',
    re: new RegExp(
      `\\b(?:bg|text|border|ring|fill|stroke|outline|from|via|to|divide|decoration|shadow|accent|caret|placeholder)-(?:${PALETTE}|white|black)(?:-\\d{2,3})?(?:/\\d+)?\\b`,
      'g',
    ),
  },
];

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : EXT.test(name) ? [p] : [];
  });
}

let problems = 0;
for (const file of walk(SRC)) {
  const rel = relative(ROOT, file).split(sep).join('/'); // forward slashes on Windows too
  if (ALLOWED.has(rel) || rel.endsWith('database.types.ts')) continue;
  const lines = readFileSync(file, 'utf8').split(/\r?\n/);
  lines.forEach((line, i) => {
    // Comments can talk about colors.
    const code = line.replace(/\/\/.*$/, '').replace(/\/\*.*?\*\//g, '');
    for (const { name, re } of RULES) {
      for (const m of code.matchAll(re)) {
        problems++;
        console.error(
          `${rel}:${i + 1}: ${name} "${m[0]}". Use a token from src/styles/tokens.css.`,
        );
      }
    }
  });
}

if (problems) {
  console.error(`\ncheck-ui-tokens: ${problems} problem(s). See docs/UI_GUIDELINES.md#colors.`);
  process.exit(1);
}
console.log('check-ui-tokens: no raw colors outside src/styles/tokens.css.');
