import type { Maimai2Music, Maimai2MusicDetail } from './models';

// The catalog may encode charts as an array or as an object keyed by difficulty.
export function musicDetailEntries(details: Maimai2Music['details'] | null | undefined): Array<[number, Maimai2MusicDetail]> {
  const entries: Array<[number, Maimai2MusicDetail]> = [];
  for (const [key, detail] of Object.entries(details ?? {})) {
    const index = Number(key);
    if (detail && Number.isSafeInteger(index) && index >= 0 && String(index) === key) {
      entries.push([index, detail]);
    }
  }
  return entries;
}
