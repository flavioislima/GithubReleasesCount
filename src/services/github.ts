import type { GitHubRelease } from '../types/github';

const GITHUB_API_BASE = 'https://api.github.com';
export const NO_EXTENSION = 'no extension';

export type Architecture = 'x86_64' | 'arm64' | 'armv7' | 'i386' | 'universal' | 'unknown';

export async function fetchReleases(owner: string, repo: string): Promise<GitHubRelease[]> {
  const allReleases: GitHubRelease[] = [];
  let page = 1;
  const perPage = 100;

  while (true) {
    const url = new URL(`${GITHUB_API_BASE}/repos/${owner}/${repo}/releases`);
    url.searchParams.set('page', page.toString());
    url.searchParams.set('per_page', perPage.toString());

    const response = await fetch(url.toString(), {
      headers: {
        'Accept': 'application/vnd.github.v3+json',
      },
    });

    if (!response.ok) {
      if (response.status === 404) {
        throw new Error(`Repository "${owner}/${repo}" not found`);
      }
      if (response.status === 403 || response.status === 429) {
        const remaining = response.headers.get('x-ratelimit-remaining');
        const resetUnix = response.headers.get('x-ratelimit-reset');
        if (remaining === '0' && resetUnix) {
          const reset = new Date(parseInt(resetUnix, 10) * 1000);
          throw new Error(
            `GitHub API rate limit reached. Try again after ${reset.toLocaleTimeString()}. ` +
            `(Unauthenticated limit is 60 requests/hour per IP.)`,
          );
        }
      }
      throw new Error(`GitHub API error: ${response.status} ${response.statusText}`);
    }

    const releases: GitHubRelease[] = await response.json();

    if (releases.length === 0) {
      break;
    }

    allReleases.push(...releases);

    if (releases.length < perPage) {
      break;
    }

    page++;
  }

  return allReleases;
}

const COMPOUND_EXTENSIONS = ['.tar.gz', '.tar.xz', '.tar.zst', '.tar.bz2', '.pkg.tar.zst'];

export function getFileExtension(filename: string): string {
  const lower = filename.toLowerCase();
  for (const ext of COMPOUND_EXTENSIONS) {
    if (lower.endsWith(ext)) return ext;
  }
  const match = filename.match(/\.([^.]+)$/);
  return match ? `.${match[1].toLowerCase()}` : NO_EXTENSION;
}

export function detectArchitecture(filename: string): Architecture {
  const name = filename.toLowerCase();
  if (/(^|[^a-z0-9])(arm64|aarch64)([^a-z0-9]|$)/.test(name)) return 'arm64';
  if (/(^|[^a-z0-9])(x86[_-]64|x86_64|amd64|x64|win64)([^a-z0-9]|$)/.test(name)) return 'x86_64';
  if (/(^|[^a-z0-9])(armv7l?|armhf|armv7)([^a-z0-9]|$)/.test(name)) return 'armv7';
  if (/(^|[^a-z0-9])universal2?([^a-z0-9]|$)/.test(name)) return 'universal';
  if (/(^|[^a-z0-9])(i386|i686|ia32|win32)([^a-z0-9]|$)/.test(name)) return 'i386';
  if (/(^|[^a-z0-9])x86([^a-z0-9_-]|$)/.test(name)) return 'i386';
  return 'unknown';
}
