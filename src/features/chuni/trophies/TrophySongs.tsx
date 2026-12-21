import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowDown, ArrowUp, CircleHelp, CircleMinus, Info, Music2, Search } from 'lucide-react';
import { enableImages } from '@/lib/utils';
import { ChuniJacket } from '../ChuniJacket';
import { ChuniV2Pagination } from '../ChuniV2Pagination';
import { ChuniV2SongScoreRanking } from '../ChuniV2SongScoreRanking';
import type { ChuniV2Song } from '../song-models';
import { DIFFICULTIES, MASTER, type Tier } from './catalog';
import {
  met,
  progressFor,
  THRESHOLDS,
  type Chart,
  type GroupProgress,
  type ProgressMode,
  type SongProgress,
} from './progress';

const PAGE_SIZE = 12;
const filters = ['All', 'Remaining', 'Achieved', 'Unplayed', 'Unknown'] as const;
type Filter = (typeof filters)[number];
const translation = { keyPrefix: 'ChuniV2.TrophyPage' };

// Sort on the same corrected chart values that we display. Unknown levels stay last.
function constant(song: SongProgress, difficulty: number) {
  const level = song.music?.levels[difficulty];
  if (!level?.enable) return;
  return level.level * 100 + level.levelDecimal;
}

function match(chart: Chart, tier: Tier, filter: Filter) {
  switch (filter) {
    case 'All':
      return true;
    case 'Remaining':
      return met(chart, tier) === false;
    case 'Achieved':
      return met(chart, tier) === true;
    case 'Unplayed':
      return chart === null;
    case 'Unknown':
      return met(chart, tier) === undefined;
  }
}

function normal(text: string) {
  return text.normalize('NFKC').toLowerCase().replace(/\s/g, '');
}

function SongRow({
  song,
  tier,
  indices,
  difficulty,
  open,
}: {
  song: SongProgress;
  tier: Tier;
  indices: number[];
  difficulty: number;
  open: (music: ChuniV2Song, level: number) => void;
}) {
  const { t } = useTranslation(undefined, translation);
  const { id, music } = song;
  const name = music?.name ?? `#${id}`;
  return (
    <li className="vt-row" data-music-id={id}>
      <button
        type="button"
        className="vt-song"
        disabled={!music}
        onClick={() => music && open(music, difficulty < 0 ? MASTER : difficulty)}
      >
        <span className="vt-jacket">
          {enableImages ? <ChuniJacket musicId={id} /> : <Music2 size={21} aria-hidden="true" />}
        </span>
        <span className="vt-song-text">
          <strong title={name}>{name}</strong>
          <span>
            <span className="vt-id">#{id}</span>
            {!song.inCatalog && (
              <span className="vt-extra">{t(music ? 'Supplement' : 'Missing')}</span>
            )}
            {music?.artistName}
          </span>
        </span>
      </button>
      {indices.map((index) => {
        const chart = song.charts[index];
        const passed = met(chart, tier);
        const threshold = tier === 'Spirit' || tier === 'Tribute' ? THRESHOLDS[tier] : null;
        const gap = chart && threshold && !passed ? threshold - chart.score : 0;
        const value = constant(song, index);
        const state =
          passed == null ? 'Unknown' : passed ? 'Achieved' : chart ? 'Remaining' : 'Unplayed';
        const score = chart?.score.toLocaleString('en-US');
        const gapText = gap ? t('ShortBy', { gap: gap.toLocaleString('en-US') }) : '';
        const label = t('Details', { name, difficulty: DIFFICULTIES[index] });
        const hint = [t(state), score, gapText].filter(Boolean).join(' · ');
        return (
          <button
            type="button"
            key={index}
            className="vt-chart"
            disabled={!music}
            data-state={state}
            data-level={index}
            data-dim={difficulty >= 0 && index !== difficulty}
            aria-label={`${label} · ${hint}`}
            title={hint}
            onClick={() => music && open(music, index)}
          >
            <span className="vt-status">
              {state === 'Achieved' && <span aria-hidden="true">🎉</span>}
              {state === 'Remaining' && <CircleMinus size={14} aria-hidden="true" />}
              {state === 'Unknown' && <CircleHelp size={14} aria-hidden="true" />}
              {t(state)}
            </span>
            <span className="vt-chart-level">
              <span className="vt-diff">{DIFFICULTIES[index].slice(0, 3)}</span>
              {value != null ? (value / 100).toFixed(1) : '–'}
            </span>
            {chart && <span className="vt-score">{score}</span>}
            {gap > 0 && <small className="vt-gap">−{gap.toLocaleString('en-US')}</small>}
          </button>
        );
      })}
    </li>
  );
}

export function TrophySongs({
  group,
  tier,
  mode,
}: {
  group: GroupProgress;
  tier: Tier;
  mode: ProgressMode;
}) {
  const { t } = useTranslation(undefined, translation);
  const [query, setQuery] = useState('');
  const [selectedDifficulty, setDifficulty] = useState(-1);
  const [filter, setFilter] = useState<Filter>('All');
  const [descending, setDescending] = useState(true);
  const [page, setPage] = useState(1);
  const [detail, setDetail] = useState<{ music: ChuniV2Song; level: number } | null>(null);
  const top = useRef<HTMLElement>(null);
  const search = normal(query);
  const progress = progressFor(group, tier, mode);
  const difficulty = mode === 'confirm' ? MASTER : selectedDifficulty;
  useEffect(() => setPage(1), [mode]);
  // One row represents a song. In the four-column view MASTER is the sort key.
  const sortLevel = difficulty < 0 ? MASTER : difficulty;
  const sortName = DIFFICULTIES[sortLevel];
  const direction = t(descending ? 'Descending' : 'Ascending');
  const SortIcon = descending ? ArrowDown : ArrowUp;
  const songs = group.songs.filter(
    ({ music, id, charts }) =>
      (!search ||
        [String(id), music?.name, music?.artistName].some(
          (value) => value && normal(value).includes(search),
        )) &&
      progress.indices.some(
        (index) => (difficulty < 0 || difficulty === index) && match(charts[index], tier, filter),
      ),
  );
  songs.sort((a, b) => {
    const x = constant(a, sortLevel);
    const y = constant(b, sortLevel);
    if (x == null || y == null) return Number(x == null) - Number(y == null) || a.id - b.id;
    return (descending ? y - x : x - y) || a.id - b.id;
  });
  const current = Math.min(page, Math.max(1, Math.ceil(songs.length / PAGE_SIZE)));
  const start = (current - 1) * PAGE_SIZE;

  function reset() {
    setQuery('');
    setFilter('All');
    if (mode === 'obtain') setDifficulty(-1);
    setDescending(true);
    setPage(1);
  }

  return (
    <section ref={top} className="vt-songs" data-mode={mode}>
      {progress.unknown > 0 && (
        <div className="vt-note">
          <Info size={16} aria-hidden="true" />
          <span>{t('UnknownHint', { charts: progress.unknown })}</span>
          <button
            type="button"
            className="vt-view"
            onClick={() => {
              reset();
              setFilter('Unknown');
            }}
          >
            {t('Unknown')}
          </button>
        </div>
      )}
      <div className="vt-filters">
        <label className="vt-search">
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            className="field"
            aria-label={t('Search')}
            placeholder={t('Search')}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
          />
        </label>
        {mode === 'obtain' && (
          <select
            className="choice-field"
            aria-label={t('Difficulty')}
            value={difficulty}
            onChange={(e) => {
              setDifficulty(Number(e.target.value));
              setPage(1);
            }}
          >
            <option value={-1}>{t('AllDiff')}</option>
            {DIFFICULTIES.map((name, index) => (
              <option key={name} value={index}>
                {name}
              </option>
            ))}
          </select>
        )}
        <select
          className="choice-field"
          aria-label={t('Status')}
          value={filter}
          onChange={(e) => {
            setFilter(e.target.value as Filter);
            setPage(1);
          }}
        >
          {filters.map((value) => (
            <option key={value} value={value}>
              {t(value)}
            </option>
          ))}
        </select>
        <button
          type="button"
          className="vt-sort"
          aria-label={t('SortConstant', { difficulty: sortName, direction })}
          title={t('SortConstant', { difficulty: sortName, direction })}
          onClick={() => {
            setDescending(!descending);
            setPage(1);
          }}
        >
          <SortIcon size={16} aria-hidden="true" />
          {sortName.slice(0, 3)} {direction}
        </button>
        <span className="vt-matches" aria-live="polite">
          {t('Matches', { songs: songs.length })}
        </span>
        {(query || filter !== 'All' || (mode === 'obtain' && difficulty >= 0) || !descending) && (
          <button type="button" className="vt-view" onClick={reset}>
            {t('Reset')}
          </button>
        )}
      </div>
      {songs.length === 0 ? (
        <div className="vt-empty panel" role="status">
          {t(
            progress.completed === progress.total && filter === 'Remaining' && !query
              ? 'Finished'
              : 'NoMatches',
          )}
        </div>
      ) : (
        <div className="panel vt-table">
          <div className="vt-columns">
            <span>{t('Song')}</span>
            {progress.indices.map((index) => (
              <span key={index} data-level={index}>
                <span className="vt-diff" aria-hidden="true">
                  {DIFFICULTIES[index].slice(0, 3)}
                </span>
                <span className="vt-diff-name">{DIFFICULTIES[index]}</span>{' '}
                <small>
                  {group.tiers[tier].byLevel[index]}/{group.songs.length}
                </small>
              </span>
            ))}
          </div>
          <ul className="list-plain m-0">
            {songs.slice(start, start + PAGE_SIZE).map((song) => (
              <SongRow
                song={song}
                key={song.id}
                tier={tier}
                indices={progress.indices}
                difficulty={difficulty}
                open={(music, level) => setDetail({ music, level })}
              />
            ))}
          </ul>
        </div>
      )}
      {songs.length > PAGE_SIZE && (
        <div className="vt-pagination">
          <ChuniV2Pagination
            current={current}
            pageSize={PAGE_SIZE}
            totalItems={songs.length}
            onPageChange={(value) => {
              setPage(value);
              top.current?.scrollIntoView({ block: 'start' });
            }}
          />
        </div>
      )}
      <ChuniV2SongScoreRanking
        music={detail?.music ?? null}
        initialLevel={detail?.level}
        open={!!detail}
        onClose={() => setDetail(null)}
      />
    </section>
  );
}
