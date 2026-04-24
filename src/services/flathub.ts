export interface FlathubStats {
  id: string;
  installs_total: number;
  installs_last_month: number;
  installs_last_7_days: number;
  installs_per_day: Record<string, number>;
}

const FLATHUB_URL = (appId: string) => `https://flathub.org/api/v2/stats/${appId}`;

const PROXY_WRAPPERS: Array<(u: string) => string> = [
  (u) => u,
  (u) => `https://corsproxy.io/?${encodeURIComponent(u)}`,
  (u) => `https://api.allorigins.win/raw?url=${encodeURIComponent(u)}`,
];

class FlathubNotFoundError extends Error {}

export async function fetchFlathubStats(appId: string): Promise<FlathubStats> {
  const target = FLATHUB_URL(appId);
  let lastError: unknown = null;

  for (const wrap of PROXY_WRAPPERS) {
    try {
      const res = await fetch(wrap(target));
      if (res.status === 404) {
        throw new FlathubNotFoundError(`Flathub app "${appId}" not found`);
      }
      if (!res.ok) {
        lastError = new Error(`HTTP ${res.status} ${res.statusText}`);
        continue;
      }
      return (await res.json()) as FlathubStats;
    } catch (e) {
      if (e instanceof FlathubNotFoundError) throw e;
      lastError = e;
    }
  }

  const detail = lastError instanceof Error ? lastError.message : '';
  throw new Error(
    `Flathub API unreachable (tried direct + 2 proxies).${detail ? ' ' + detail : ''}`,
  );
}
