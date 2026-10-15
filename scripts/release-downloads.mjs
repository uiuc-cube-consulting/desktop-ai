// Which release files members download for a FIRST install, and the stable names they're
// published under in the public `app-releases` bucket (download/<name>). Used by
// publish-release-to-supabase.mjs. The repo is private, so GitHub Release links won't do.
//
// tauri-action names assets like "CUBE Desktop AI_0.9.0_aarch64.dmg".
export const DOWNLOADS = [
  { name: 'CUBE-Desktop-AI-mac-apple-silicon.dmg', match: /_aarch64\.dmg$/ },
  { name: 'CUBE-Desktop-AI-mac-intel.dmg', match: /_x64\.dmg$/ },
  { name: 'CUBE-Desktop-AI-windows-setup.exe', match: /_x64-setup\.exe$/ },
];

/**
 * Map the release's files to their stable download names. Throws if any installer is
 * missing, so a half-built release never replaces working download links.
 */
export function pickDownloads(files) {
  return DOWNLOADS.map(({ name, match }) => {
    const found = files.filter((f) => match.test(f));
    if (found.length !== 1) {
      throw new Error(
        `Expected exactly one release file for ${name}, found ${found.length ? found.join(', ') : 'none'}`,
      );
    }
    return { file: found[0], name };
  });
}
