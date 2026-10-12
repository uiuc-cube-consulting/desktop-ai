// Tests must pass with no network and no API keys. Any real fetch is a bug in the test:
// inject a fake fetch (see src/test/fakes.ts) instead.
import { beforeEach } from 'vitest';

beforeEach(() => {
  globalThis.fetch = (input: RequestInfo | URL) => {
    throw new Error(`Network access in tests is not allowed: ${String(input)}`);
  };
});
