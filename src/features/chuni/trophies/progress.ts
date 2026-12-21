import {
  DIFFICULTIES,
  MASTER,
  TIERS,
  type TargetSong,
  type Tier,
  type TrophyGroup,
} from './catalog';

export const THRESHOLDS = { Spirit: 975_000, Tribute: 1_007_500 };

interface Best {
  score: number;
  justice?: boolean;
  chain?: boolean;
}

// null = verified unplayed, undefined = insufficient data for this chart.
export type Chart = Best | null | undefined;
export type Scores = Map<string, Best | null>;

function integer(value: unknown) {
  if (typeof value === 'string' && /^\d+$/.test(value)) return Number(value);
  if (typeof value === 'number' && Number.isInteger(value)) return value;
}

function flag(value: unknown) {
  if (value === true || value === 'true' || integer(value) === 1) return true;
  if (value === false || value === 'false' || integer(value) === 0) return false;
}

export function readScores(data: unknown): Scores {
  if (
    !data ||
    typeof data !== 'object' ||
    !('userMusicDetailList' in data) ||
    !Array.isArray(data.userMusicDetailList)
  ) {
    throw new Error('Missing userMusicDetailList');
  }
  const result: Scores = new Map();
  for (const item of data.userMusicDetailList) {
    const level = integer(item?.level);
    const musicId = integer(item?.musicId);
    if (level == null || level < 0 || musicId == null) throw new Error('Invalid music record');
    if (level >= DIFFICULTIES.length) continue;
    const score = integer(item.scoreMax);
    if (score == null || score < 0 || score > 1_010_000) throw new Error('Invalid scoreMax');
    const key = `${musicId}:${level}`;
    const previous = result.get(key);
    if (score === 0 && !integer(item.playCount)) {
      if (!previous) result.set(key, null);
      continue;
    }
    const chain = integer(item.fullChain);
    // Keep the best lamps independently of the play with the highest score.
    result.set(key, {
      score: Math.max(previous?.score ?? 0, score),
      justice: previous?.justice || score === 1_010_000 || flag(item.isAllJustice),
      chain: previous?.chain || (chain != null && chain >= 0 && chain <= 3 ? chain > 0 : undefined),
    });
  }
  return result;
}

export function unwrap(payload: unknown) {
  return payload && typeof payload === 'object' && 'data' in payload ? payload.data : payload;
}

export function readOwned(payload: unknown): Set<number> | undefined {
  const items = unwrap(payload);
  if (!Array.isArray(items)) return;
  const ids = new Set<number>();
  for (const item of items) {
    if (flag(item?.isValid) === false) continue;
    const id = integer(item?.itemId);
    if (id == null) return;
    ids.add(id);
  }
  return ids;
}

export function met(chart: Chart, tier: Tier): boolean | undefined {
  if (chart === undefined) return undefined;
  if (chart === null) return false;
  if (tier === 'Legend') return chart.justice;
  if (tier === 'Forever') return chart.chain;
  return chart.score >= THRESHOLDS[tier];
}

export type ProgressMode = 'obtain' | 'confirm';
export type TrophyStatus = 'Owned' | 'Confirmed' | 'NotOwned' | 'UnknownOwned';

interface TierProgress {
  byLevel: number[];
  unknownByLevel: number[];
  status: TrophyStatus;
}

export interface SongProgress extends TargetSong {
  charts: Chart[];
}

export interface GroupProgress {
  name: string;
  songs: SongProgress[];
  tiers: Record<Tier, TierProgress>;
}

const levels = { obtain: DIFFICULTIES.map((_, i) => i), confirm: [MASTER] };

// The mode changes the counted charts, never the player's inventory or confirmation.
export function progressFor(group: GroupProgress, tier: Tier, mode: ProgressMode) {
  const { byLevel, unknownByLevel, status } = group.tiers[tier];
  const indices = levels[mode];
  return {
    indices,
    status,
    total: group.songs.length * indices.length,
    completed: indices.reduce((sum, i) => sum + byLevel[i], 0),
    unknown: indices.reduce((sum, i) => sum + unknownByLevel[i], 0),
  };
}

export function calculateGroup(
  group: TrophyGroup,
  scores: Scores,
  trophies?: Set<number>,
): GroupProgress {
  const songs = group.songs.map((song) => {
    // The full export can contain scores for songs missing from the static catalog.
    // A reported regular chart confirms this song is covered by the server.
    const reported = song.inCatalog || DIFFICULTIES.some((_, i) => scores.has(`${song.id}:${i}`));
    const charts = DIFFICULTIES.map((_, level) => {
      const key = `${song.id}:${level}`;
      if (scores.has(key)) return scores.get(key);
      return reported && song.music?.levels[level]?.enable ? null : undefined;
    });
    return { ...song, charts };
  });

  const tiers = {} as GroupProgress['tiers'];
  for (const tier of TIERS) {
    const id = group.trophyIds[tier];
    const byLevel = DIFFICULTIES.map(() => 0);
    const unknownByLevel = DIFFICULTIES.map(() => 0);
    for (const song of songs) {
      for (const [level, chart] of song.charts.entries()) {
        const achieved = met(chart, tier);
        if (achieved) byLevel[level]++;
        if (achieved === undefined) unknownByLevel[level]++;
      }
    }
    const owned = id == null ? undefined : trophies?.has(id);
    const confirmed = songs.length > 0 && byLevel[MASTER] === songs.length;
    const status = owned
      ? 'Owned'
      : confirmed
        ? 'Confirmed'
        : owned === false
          ? 'NotOwned'
          : 'UnknownOwned';
    tiers[tier] = { byLevel, unknownByLevel, status };
  }
  return { name: group.name, songs, tiers };
}
