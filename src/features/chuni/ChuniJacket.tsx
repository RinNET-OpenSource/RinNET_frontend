import { useEffect, useMemo, useState } from 'react';
import { Music2 } from 'lucide-react';
import { padDigits } from '@/lib/format';
import { assetsHost, enableImages } from '@/lib/utils';

const officialBase = 'https://new.chunithm-net.com/chuni-mobile/html/mobile/img/';
const failed = new Set<number>();

// A single missing jacket should not redirect unrelated songs. After several different
// failures, let new rows skip the CDN for a short time, then try it again.
function rememberFailure(id: number) {
  if (!failed.size) window.setTimeout(() => failed.clear(), 5 * 60_000);
  failed.add(id);
}

export function useChuniJacket(musicId?: number) {
  const [failedId, setFailedId] = useState<number>();
  const [backup, setBackup] = useState<{ id: number; url?: string }>();
  const skipCdn = useMemo(
    () => musicId != null && (failed.has(musicId) || failed.size >= 3),
    [musicId],
  );
  const useBackup = skipCdn || musicId === failedId;

  useEffect(() => {
    if (!enableImages || !musicId || !useBackup) return;
    let active = true;
    // Only load the local filename index when needed. Never send a score or card ID.
    void import('./jacket-files.json')
      .then(({ default: files }) => {
        const file = (files as Record<number, string>)[musicId];
        if (active) setBackup({ id: musicId, url: file ? officialBase + file : undefined });
      })
      .catch(() => {
        if (active) setBackup({ id: musicId });
      });
    return () => {
      active = false;
    };
  }, [musicId, useBackup]);

  if (!enableImages || !musicId) return {};
  if (useBackup) {
    return {
      src: backup?.id === musicId ? backup.url : undefined,
      referrerPolicy: 'no-referrer' as const,
      onError: () => setBackup({ id: musicId }),
    };
  }
  return {
    src: `${assetsHost}assets/chuni/jacket/CHU_UI_Jacket_${padDigits(musicId, 4)}.webp`,
    onError: () => {
      rememberFailure(musicId);
      setFailedId(musicId);
    },
  };
}

export function ChuniJacket({ musicId, className }: { musicId: number; className?: string }) {
  const image = useChuniJacket(musicId);
  if (!enableImages) return null;
  return image.src ? (
    <img {...image} className={className} alt="" loading="lazy" />
  ) : (
    <span
      className={`${className ?? ''} grid place-items-center bg-muted text-muted-foreground`}
      aria-hidden="true"
    >
      <Music2 size={21} />
    </span>
  );
}
