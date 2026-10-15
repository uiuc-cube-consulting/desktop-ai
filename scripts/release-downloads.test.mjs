import { describe, expect, it } from 'vitest';
import { pickDownloads } from './release-downloads.mjs';

const release = [
  'CUBE Desktop AI_0.9.0_aarch64.dmg',
  'CUBE Desktop AI_0.9.0_x64.dmg',
  'CUBE Desktop AI_0.9.0_x64-setup.exe',
  'CUBE Desktop AI_0.9.0_x64-setup.exe.sig',
  'CUBE Desktop AI_0.9.0_x64_en-US.msi',
  'CUBE Desktop AI_aarch64.app.tar.gz',
  'CUBE Desktop AI_aarch64.app.tar.gz.sig',
  'latest.json',
];

describe('pickDownloads', () => {
  it('maps each installer to a stable download name', () => {
    expect(pickDownloads(release)).toEqual([
      { file: 'CUBE Desktop AI_0.9.0_aarch64.dmg', name: 'CUBE-Desktop-AI-mac-apple-silicon.dmg' },
      { file: 'CUBE Desktop AI_0.9.0_x64.dmg', name: 'CUBE-Desktop-AI-mac-intel.dmg' },
      {
        file: 'CUBE Desktop AI_0.9.0_x64-setup.exe',
        name: 'CUBE-Desktop-AI-windows-setup.exe',
      },
    ]);
  });

  it('refuses a release that is missing an installer', () => {
    expect(() => pickDownloads(release.filter((f) => !f.endsWith('_x64.dmg')))).toThrow(
      /mac-intel.dmg, found none/,
    );
  });
});
