import { RELEASES } from '../releases';
import type { ChuniV2Song } from '../song-models';
import roster from './mate-plus.json';
import supplement from './supplement.json';
import changes from './level-changes.json';

export const DIFFICULTIES = ['BASIC', 'ADVANCED', 'EXPERT', 'MASTER'] as const;
export const MASTER = 3;
export const TIERS = ['Spirit', 'Tribute', 'Legend', 'Forever'] as const;
export type Tier = (typeof TIERS)[number];

export interface TargetSong {
  id: number;
  music?: ChuniV2Song;
  inCatalog: boolean;
}

export interface TrophyGroup {
  name: string;
  songs: TargetSong[];
  trophyIds: Record<Tier, number | undefined>;
}

function chart(constant: number, diff: number) {
  const level = Math.floor(constant);
  return { enable: true, diff, level, levelDecimal: Math.round((constant - level) * 100) };
}

// Supplemental charts never enter IndexedDB. ULTIMA is available to the detail drawer only.
const supplements = new Map(supplement.map((song) => [song.musicId, song]));
function fallback(musicId: number, releaseVersion: string): ChuniV2Song | undefined {
  const song = supplements.get(musicId);
  if (!song) return;
  const { name, artistName, genre, constants } = song;
  const levels: ChuniV2Song['levels'] = {};
  constants.forEach((constant, diff) => {
    levels[diff] = chart(constant, diff);
  });
  return { musicId, name, artistName, genre, levels, sotrName: name, releaseVersion };
}

function normalize(name: string) {
  return name.normalize('NFKC').trim().replace(/\s+/g, ' ').toUpperCase();
}

export function buildCatalog(music: ChuniV2Song[], trophies: { id: number; name: string }[]) {
  const byId = new Map(music.map((song) => [song.musicId, song]));
  const byName = new Map(trophies.map(({ name, id }) => [normalize(name), id]));

  // Only patch a known Mate value. Leave newer server data and the shared cache intact.
  for (const [id, diff, previous, current] of changes) {
    const song = byId.get(id);
    const level = song?.levels[diff];
    if (
      song &&
      level?.enable &&
      level.level * 100 + level.levelDecimal === Math.round(previous * 100)
    ) {
      byId.set(id, { ...song, levels: { ...song.levels, [diff]: chart(current, diff) } });
    }
  }

  // The roster contains only current JP targets grouped by the debut of their regular charts.
  // An outdated local catalog must neither resurrect removals nor shrink a denominator.
  return RELEASES.filter(([release]) => release in roster)
    .map(([release, name]): TrophyGroup => {
      const songs = roster[release].map((id) => {
        const song = byId.get(id);
        return { id, music: song ?? fallback(id, release), inCatalog: !!song };
      });
      const trophyIds = {} as TrophyGroup['trophyIds'];
      for (const tier of TIERS) {
        trophyIds[tier] = byName.get(normalize(`${tier} of ${name}`));
      }
      // Match whole names only. A login trophy containing "Mate" or "Forever" is unrelated.
      trophyIds.Forever ??= byName.get(`${name} FOREVER`);
      return { name, songs, trophyIds };
    })
    .reverse();
}
