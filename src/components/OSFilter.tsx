import { useMemo, useState } from 'react';
import type { AssetDownloadData } from '../types/github';
import type { Architecture } from '../services/github';

interface OSFilterProps {
  assets: AssetDownloadData[];
  flathubDownloads?: number;
}

type OperatingSystem = 'windows' | 'macos' | 'linux' | 'other';

interface ArchBreakdown {
  arch: Architecture;
  downloads: number;
}

interface OSStats {
  os: OperatingSystem;
  label: string;
  extensions: string[];
  totalDownloads: number;
  icon: string;
  color: string;
  byArch: ArchBreakdown[];
}

const OS_EXTENSIONS: Record<OperatingSystem, string[]> = {
  windows: ['.exe', '.msi'],
  macos: ['.dmg', '.pkg'],
  linux: ['.rpm', '.deb', '.pacman', '.appimage', '.xz', '.tar.gz', '.tar.xz', '.tar.zst', '.pkg.tar.zst', '.snap', '.flatpak', '.flatpakref'],
  other: [],
};

const OS_LABELS: Record<OperatingSystem, string> = {
  windows: 'Windows',
  macos: 'macOS',
  linux: 'Linux',
  other: 'Other',
};

const OS_ICONS: Record<OperatingSystem, string> = {
  windows: '🪟',
  macos: '🍎',
  linux: '🐧',
  other: '📦',
};

const OS_COLORS: Record<OperatingSystem, { bg: string; text: string; border: string }> = {
  windows: { bg: 'bg-blue-50', text: 'text-blue-700', border: 'border-blue-200' },
  macos: { bg: 'bg-gray-50', text: 'text-gray-700', border: 'border-gray-200' },
  linux: { bg: 'bg-orange-50', text: 'text-orange-700', border: 'border-orange-200' },
  other: { bg: 'bg-purple-50', text: 'text-purple-700', border: 'border-purple-200' },
};

const ARCH_LABELS: Record<Architecture, string> = {
  x86_64: 'x86_64',
  arm64: 'arm64',
  armv7: 'armv7',
  i386: 'i386',
  universal: 'universal',
  unknown: 'unknown',
};

function buildArchBreakdown(assets: AssetDownloadData[]): ArchBreakdown[] {
  const byArch = new Map<Architecture, number>();
  for (const a of assets) {
    byArch.set(a.architecture, (byArch.get(a.architecture) ?? 0) + a.downloadCount);
  }
  return Array.from(byArch.entries())
    .map(([arch, downloads]) => ({ arch, downloads }))
    .sort((a, b) => b.downloads - a.downloads);
}

export function OSFilter({ assets, flathubDownloads }: OSFilterProps) {
  const [openDetails, setOpenDetails] = useState<Record<OperatingSystem, boolean>>({
    windows: false,
    macos: false,
    linux: false,
    other: false,
  });

  const osStats = useMemo((): OSStats[] => {
    const stats: OSStats[] = [];
    const allOsExtensions = new Set<string>();

    (['windows', 'macos', 'linux'] as OperatingSystem[]).forEach((os) => {
      const extensions = OS_EXTENSIONS[os];
      extensions.forEach(ext => allOsExtensions.add(ext));

      const osAssets = assets.filter((asset) =>
        extensions.includes(asset.extension.toLowerCase()),
      );
      let totalDownloads = osAssets.reduce((sum, asset) => sum + asset.downloadCount, 0);
      const byArch = buildArchBreakdown(osAssets);

      if (os === 'linux' && flathubDownloads != null) {
        totalDownloads += flathubDownloads;
        const existing = byArch.find((a) => a.arch === 'unknown');
        if (existing) {
          existing.downloads += flathubDownloads;
        } else {
          byArch.push({ arch: 'unknown', downloads: flathubDownloads });
        }
        byArch.sort((a, b) => b.downloads - a.downloads);
      }

      stats.push({
        os,
        label: OS_LABELS[os],
        extensions,
        totalDownloads,
        icon: OS_ICONS[os],
        color: OS_COLORS[os].bg,
        byArch,
      });
    });

    const otherAssets = assets.filter(
      (asset) => !allOsExtensions.has(asset.extension.toLowerCase()),
    );
    stats.push({
      os: 'other',
      label: OS_LABELS.other,
      extensions: [],
      totalDownloads: otherAssets.reduce((sum, asset) => sum + asset.downloadCount, 0),
      icon: OS_ICONS.other,
      color: OS_COLORS.other.bg,
      byArch: buildArchBreakdown(otherAssets),
    });

    return stats;
  }, [assets, flathubDownloads]);

  const totalDownloads = osStats.reduce((sum, s) => sum + s.totalDownloads, 0);

  const toggle = (os: OperatingSystem) =>
    setOpenDetails((prev) => ({ ...prev, [os]: !prev[os] }));

  return (
    <div className="bg-white rounded-lg shadow p-6 mt-6">
      <h3 className="text-lg font-semibold mb-4 text-gray-800">Downloads by Operating System</h3>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {osStats.map((stat) => {
          const percentage = totalDownloads > 0
            ? ((stat.totalDownloads / totalDownloads) * 100).toFixed(1)
            : '0';
          const colors = OS_COLORS[stat.os];
          const showFlathub = stat.os === 'linux' && flathubDownloads != null;
          const hasArchSplit =
            stat.byArch.length > 1 ||
            (stat.byArch.length === 1 && stat.byArch[0].arch !== 'unknown');
          const isOpen = openDetails[stat.os];

          return (
            <div
              key={stat.os}
              className={`${colors.bg} ${colors.border} border rounded-lg p-4 text-center`}
            >
              <div className="text-2xl mb-2">{stat.icon}</div>
              <div className={`font-semibold ${colors.text}`}>{stat.label}</div>
              <div className="text-xl font-bold text-gray-800 mt-1">
                {stat.totalDownloads.toLocaleString()}
              </div>
              <div className="text-sm text-gray-500">{percentage}%</div>
              {stat.extensions.length > 0 && (
                <div className="text-xs text-gray-400 mt-2">
                  {stat.extensions.join(', ')}
                  {showFlathub && ', Flathub'}
                </div>
              )}
              {showFlathub && (
                <div className="text-xs text-green-600 mt-1">
                  +{flathubDownloads.toLocaleString()} from Flathub
                </div>
              )}
              {hasArchSplit && stat.totalDownloads > 0 && (
                <div className="mt-3 text-left">
                  <button
                    type="button"
                    onClick={() => toggle(stat.os)}
                    className={`w-full text-xs font-medium ${colors.text} hover:underline focus:outline-none flex items-center justify-center`}
                    aria-expanded={isOpen}
                  >
                    <span className="mr-1">{isOpen ? '▾' : '▸'}</span>
                    {isOpen ? 'Hide architectures' : 'Show architectures'}
                  </button>
                  {isOpen && (
                    <ul className="mt-2 space-y-1">
                      {stat.byArch.map(({ arch, downloads }) => {
                        const archPct = stat.totalDownloads > 0
                          ? ((downloads / stat.totalDownloads) * 100).toFixed(1)
                          : '0';
                        return (
                          <li
                            key={arch}
                            className="flex justify-between text-xs text-gray-700"
                          >
                            <span className="font-mono">{ARCH_LABELS[arch]}</span>
                            <span>
                              {downloads.toLocaleString()}{' '}
                              <span className="text-gray-400">({archPct}%)</span>
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
