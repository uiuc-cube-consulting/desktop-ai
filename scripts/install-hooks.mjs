#!/usr/bin/env node
// Runs on `npm install` (package.json "prepare"): points git at .githooks so the
// pre-commit secret check runs. Written in Node rather than shell so it works under
// Windows' cmd.exe too. Never fails the install (e.g. outside a git checkout).
import { execFileSync } from 'node:child_process';

try {
  execFileSync('git', ['config', 'core.hooksPath', '.githooks'], { stdio: 'ignore' });
} catch {
  // Not a git checkout, or git isn't installed: nothing to do.
}
