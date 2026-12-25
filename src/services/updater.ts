import type { AppUpdateInfo } from '../types/telemetry';

const GITHUB_RELEASE_API =
  'https://api.github.com/repos/Nisarg0077/NatTrack-Rust/releases/latest';
const GITHUB_RELEASES_LIST_API =
  'https://api.github.com/repos/Nisarg0077/NatTrack-Rust/releases?per_page=1';

const TRUSTED_RELEASE_HOSTS = new Set([
  'github.com',
  'objects.githubusercontent.com',
  'github-releases.githubusercontent.com',
  'release-assets.githubusercontent.com',
]);

export function isTrustedGitHubAssetUrl(rawUrl: string | null | undefined): boolean {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return false;
  }
  if (parsed.protocol !== 'https:') return false;
  if (parsed.username || parsed.password) return false;
  return TRUSTED_RELEASE_HOSTS.has(parsed.hostname.toLowerCase());
}

export function compareSemver(a: string, b: string): number {
  const parse = (v: string) =>
    v
      .replace(/^v/i, '')
      .split('-')[0]
      .split('.')
      .map((n) => parseInt(n, 10) || 0);
  const pa = parse(a);
  const pb = parse(b);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const da = pa[i] ?? 0;
    const db = pb[i] ?? 0;
    if (da > db) return 1;
    if (da < db) return -1;
  }
  return 0;
}

export async function checkGitHubReleaseUpdate(
  currentVersion: string,
  platform: string
): Promise<AppUpdateInfo> {
  let resp = await fetch(GITHUB_RELEASE_API, {
    headers: { Accept: 'application/vnd.github+json' },
  });

  let release: any = null;
  if (resp.status === 404) {
    const listResp = await fetch(GITHUB_RELEASES_LIST_API, {
      headers: { Accept: 'application/vnd.github+json' },
    });
    if (listResp.ok) {
      const list = await listResp.json();
      if (Array.isArray(list) && list.length > 0) {
        release = list[0];
      } else {
        return {
          available: false,
          current_version: currentVersion,
          latest_version: currentVersion,
          release_name: `v${currentVersion}`,
          release_notes: '',
          release_url: 'https://github.com/Nisarg0077/NatTrack-Rust/releases',
          download_url: null,
          asset_name: null,
          asset_size_bytes: null,
        };
      }
    } else {
      throw new Error(`GitHub Releases check failed (${listResp.status})`);
    }
  } else if (!resp.ok) {
    throw new Error(`GitHub Releases check failed (${resp.status})`);
  } else {
    release = await resp.json();
  }
  const tag: string = release.tag_name || `v${currentVersion}`;
  const latestVersion = tag.replace(/^v/i, '');
  const available = compareSemver(latestVersion, currentVersion) > 0;

  const assets: Array<{ name: string; browser_download_url: string; size?: number }> =
    Array.isArray(release.assets) ? release.assets : [];

  let matched = null;
  if (platform === 'android') {
    matched =
      assets.find((a) => a.name.toLowerCase().endsWith('-arm64-release.apk')) ||
      assets.find((a) => a.name.toLowerCase().endsWith('.apk') && !a.name.toLowerCase().includes('debug')) ||
      assets.find((a) => a.name.toLowerCase().endsWith('.apk'));
  } else if (platform === 'windows') {
    matched =
      assets.find((a) => a.name.toLowerCase().endsWith('-setup.exe')) ||
      assets.find((a) => a.name.toLowerCase().endsWith('.msi')) ||
      assets.find((a) => a.name.toLowerCase().endsWith('.exe'));
  }

  const safeReleaseUrl = isTrustedGitHubAssetUrl(release.html_url)
    ? release.html_url
    : 'https://github.com/Nisarg0077/NatTrack-Rust/releases';
  const safeDownloadUrl = isTrustedGitHubAssetUrl(matched?.browser_download_url)
    ? matched!.browser_download_url
    : null;

  return {
    available,
    current_version: currentVersion,
    latest_version: latestVersion,
    release_name: release.name || tag,
    release_notes: release.body || '',
    release_url: safeReleaseUrl,
    download_url: safeDownloadUrl,
    asset_name: safeDownloadUrl ? matched?.name ?? null : null,
    asset_size_bytes: safeDownloadUrl ? matched?.size ?? null : null,
  };
}
