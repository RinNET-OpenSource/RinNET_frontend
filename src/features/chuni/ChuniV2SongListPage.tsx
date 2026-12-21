import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { dbGetAll } from '@/lib/db/db';
import { preloadStates } from '@/lib/db/preload';
import { notice } from '@/lib/message';
import { useStore } from '@/lib/store';
import { ChuniJacket } from './ChuniJacket';
import { ChuniV2Pagination } from './ChuniV2Pagination';
import { ChuniV2SongScoreRanking } from './ChuniV2SongScoreRanking';
import { RELEASES } from './releases';
import type { ChuniV2Song, ChuniV2SongLevelInfo } from './song-models';
import './ChuniV2SongListPage.css';

const PAGE_SIZE = 15;

const GENRES = [
  ['POPS_ANIME', 'POPS & ANIME'],
  ['NICONICO', 'niconico'],
  ['TOUHOU', '東方Project'],
  ['VARIETY', 'VARIETY'],
  ['IRODORI', 'イロドリミドリ'],
  ['GEKICHUMA', 'ゲキマイ'],
  ['ORIGINAL', 'ORIGINAL'],
] as const;

const DIFFICULTY_CLASSES = [
  'difficulty-basic',
  'difficulty-advanced',
  'difficulty-expert',
  'difficulty-master',
  'difficulty-ultima',
] as const;

function songLevel(song: ChuniV2Song, difficulty: number): ChuniV2SongLevelInfo | undefined {
  return song.levels[difficulty];
}

function levelString(level: ChuniV2SongLevelInfo): string {
  return `${level.level}.${String(level.levelDecimal).charAt(0)}`;
}

function DifficultyBadge({ song, difficulty }: { song: ChuniV2Song; difficulty: number }) {
  const info = songLevel(song, difficulty);
  if (!info?.enable) return null;

  if (difficulty === 5) {
    return (
      <span className="w-auto difficulty difficulty-we tag rounded-full">
        <span className="color-we">World&apos;s End</span>
      </span>
    );
  }

  return (
    <span className={`w-auto difficulty ${DIFFICULTY_CLASSES[difficulty]} tag rounded-full`}>
      {levelString(info)}
    </span>
  );
}

/** Equivalent to the legacy Chunithm v2 song-list component. */
export function ChuniV2SongListPage() {
  const { t } = useTranslation();
  const catalogStates = useStore(preloadStates);
  const [searchParams, setSearchParams] = useSearchParams();
  const [songs, setSongs] = useState<ChuniV2Song[]>([]);
  const [releaseChecked, setReleaseChecked] = useState<boolean[]>(RELEASES.map(() => false));
  const [genreChecked, setGenreChecked] = useState<boolean[]>(GENRES.map(() => false));
  const [searchTerm, setSearchTerm] = useState('');
  const [filterOpen, setFilterOpen] = useState(false);
  const [detailMusic, setDetailMusic] = useState<ChuniV2Song | null>(null);

  const catalogReady = catalogStates.chusanMusic === 'OK';
  const currentPage = Math.max(1, Number(searchParams.get('page') ?? 1) || 1);

  useEffect(() => {
    if (!catalogReady) return;
    let active = true;
    void dbGetAll<ChuniV2Song>('chusanMusic')
      .then((items) => active && setSongs(items))
      .catch((error) => active && notice(`数据加载失败: ${String(error)}`));
    return () => {
      active = false;
    };
  }, [catalogReady]);

  const filteredSongs = useMemo(() => {
    const selectedReleases: string[] = RELEASES.filter((_, index) => releaseChecked[index]).map(
      ([release]) => release,
    );
    const selectedGenres: string[] = GENRES.filter((_, index) => genreChecked[index]).map(
      ([genre]) => genre,
    );
    const query = searchTerm.toLowerCase();

    return songs.filter((song) => {
      if (selectedReleases.length > 0 && !selectedReleases.includes(song.releaseVersion)) {
        return false;
      }
      if (selectedGenres.length > 0 && !selectedGenres.includes(song.genre)) return false;
      return (
        song.musicId === Number(searchTerm) ||
        song.name.toLowerCase().includes(query) ||
        song.artistName.toLowerCase().includes(query)
      );
    });
  }, [genreChecked, releaseChecked, searchTerm, songs]);

  const totalPages = Math.max(1, Math.ceil(filteredSongs.length / PAGE_SIZE));

  useEffect(() => {
    if (currentPage > totalPages) setSearchParams({ page: String(totalPages) }, { replace: true });
  }, [currentPage, setSearchParams, totalPages]);

  const pageSongs = filteredSongs.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const defaultFilter =
    searchTerm === '' && releaseChecked.every((value) => !value) && genreChecked.every((value) => !value);

  function changePage(page: number) {
    setSearchParams({ page: String(page) });
  }

  function resetFilter() {
    setReleaseChecked(RELEASES.map(() => false));
    setGenreChecked(GENRES.map(() => false));
    setSearchTerm('');
  }

  return (
    <div className="chuni-v2-song-list-page">
      <h1 className="page-heading">{t('ChuniV2.MusicListPage.Title')}</h1>

      <div hidden={!filterOpen} id="filterCollapse">
        <div className="flow-row mb-2 [--gutter:0.25rem]">
          <div className="w-full min-[36rem]:w-auto pt-1 me-4">
            {t('ChuniV2.MusicListPage.ReleaseVersion')}
          </div>
          <div className="w-full min-[36rem]:flex-1">
            <div className="flow-row justify-start items-center [--gutter:0.25rem]">
              {RELEASES.map(([release, label], index) => (
                <div className="w-auto" key={release}>
                  <input
                    type="checkbox"
                    className="check-input checkbox-btn"
                    value={release}
                    id={`version${index}`}
                    checked={releaseChecked[index]}
                    onChange={(event) =>
                      setReleaseChecked((current) =>
                        current.map((value, itemIndex) =>
                          itemIndex === index ? event.target.checked : value,
                        ),
                      )
                    }
                  />
                  <label className="checkbox-label" htmlFor={`version${index}`}>
                    {label}
                  </label>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="flow-row mb-2 [--gutter:0.25rem]">
          <div className="w-full min-[36rem]:w-auto pt-1 me-4">{t('ChuniV2.MusicListPage.Genre')}</div>
          <div className="w-full min-[36rem]:flex-1">
            <div className="flow-row justify-start items-center [--gutter:0.25rem]">
              {GENRES.map(([genre, label], index) => (
                <div className="w-auto" key={genre}>
                  <input
                    type="checkbox"
                    className="check-input checkbox-btn"
                    value={genre}
                    id={`genre${index}`}
                    checked={genreChecked[index]}
                    onChange={(event) =>
                      setGenreChecked((current) =>
                        current.map((value, itemIndex) =>
                          itemIndex === index ? event.target.checked : value,
                        ),
                      )
                    }
                  />
                  <label className="checkbox-label" htmlFor={`genre${index}`}>
                    {label}
                  </label>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="flow-row mb-2 [--gutter:0.25rem]">
          <div className="w-full p-0">
            <input
              type="text"
              className="field field-compact"
              placeholder={t('ChuniV2.MusicListPage.FilterPlaceholder')}
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
            />
          </div>
        </div>
      </div>

      <div className="mb-2">
        <span>{t('ChuniV2.MusicListPage.TotalSongNum', { num: filteredSongs.length })}</span>
        <a className="link-btn ms-4" onClick={() => setFilterOpen((value) => !value)}>
          {t(
            filterOpen
              ? 'ChuniV2.MusicListPage.HideFilter'
              : 'ChuniV2.MusicListPage.ShowFilter',
          )}
        </a>
        {!defaultFilter && (
          <a className="link-btn ms-4" onClick={resetFilter}>
            {t('ChuniV2.MusicListPage.ResetFilter')}
          </a>
        )}
      </div>

      <ChuniV2Pagination
        current={currentPage}
        listClassName="pager pager-compact justify-center mb-2 chuni-song-pagination"
        pageSize={PAGE_SIZE}
        totalItems={filteredSongs.length}
        onPageChange={changePage}
      />

      {pageSongs.map((song) => (
        <div
          className="interactive-panel panel mb-2 text-start select-none"
          key={song.musicId}
          onClick={() => setDetailMusic(song)}
        >
          <div className="song-info panel-body inline-row gap-2 p-0">
            <div className="jacket-container media-frame aspect-square">
              <ChuniJacket musicId={song.musicId} className="absolute inset-0 size-full rounded-s-md" />
            </div>
            <div className="overflow-hidden">
              <div className="song-info-title truncate font-bold">
                <span>
                  {song.musicId}.「{song.name}」
                </span>
              </div>
              <div className="song-info-artist truncate mb-1">
                <span>{song.artistName}</span>
              </div>
              <div className="flow-row m-0 items-center gap-2">
                {[0, 1, 2, 3, 4, 5].map((difficulty) => (
                  <DifficultyBadge song={song} difficulty={difficulty} key={difficulty} />
                ))}
              </div>
            </div>
          </div>
        </div>
      ))}

      <ChuniV2Pagination
        current={currentPage}
        listClassName="pager pager-compact justify-center mb-2 chuni-song-pagination"
        pageSize={PAGE_SIZE}
        totalItems={filteredSongs.length}
        onPageChange={changePage}
      />

      <ChuniV2SongScoreRanking
        music={detailMusic}
        open={detailMusic !== null}
        onClose={() => setDetailMusic(null)}
      />
    </div>
  );
}
