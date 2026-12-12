import { SongDetailContent, SongScoreCard } from '@/components/shared/SongDetail';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Sheet } from '@/components/ui/sheet';
import { api } from '@/lib/api/client';
import { notice } from '@/lib/message';
import { dbGetByKey } from '@/lib/db/db';
import { getCurrentUser } from '@/lib/user';
import { assetsHost } from '@/lib/utils';
import { fullWidth, ordinal, padDigits } from '@/lib/format';
import { toLevelDecimal, toTechHonorSprite } from './pipes';
import { OngekiCardLevel } from './OngekiCardLevel';
import type { OngekiCard, OngekiMusic } from './models';
import './song-score-ranking.css';

interface Ranking {
  level?: number;
  username: string;
  score: number;
}

interface ISongData {
  musicId: number;
  level: number;
  playCount: number;
  techScoreMax: number;
  techScoreRank: number;
  battleScoreMax: number;
  battleScoreRank: number;
  platinumScoreMax: number;
  maxComboCount: number;
  maxOverKill: number;
  maxTeamOverKill: number;
  clearStatus: number;
  storyWatched: boolean;
  isFullBell: boolean;
  isFullCombo: boolean;
  isAllBreake: boolean;
  isLock: boolean;
  ranking?: { rank: number; playedCount: number };
}

const SHEET_EXIT_DURATION_MS = 300;

function isLunatic(song: OngekiMusic): boolean {
  return (
    song.level0 === '0,0' && song.level1 === '0,0' && song.level2 === '0,0' && song.level3 === '0,0'
  );
}

function getLevelString(song: OngekiMusic, level: number): string {
  if (!song) return '0';
  if (level === 0) return song.level0;
  else if (level === 1) return song.level1;
  else if (level === 2) return song.level2;
  else if (level === 3) return song.level3;
  else if (level === 10) return song.level4;
  return '0';
}

const DIFF_META: Record<number, { name: string; color: string; lunatic?: boolean }> = {
  0: { name: 'Basic', color: 'color-basic' },
  1: { name: 'Advanced', color: 'color-advanced' },
  2: { name: 'Expert', color: 'color-expert' },
  3: { name: 'Master', color: 'color-master' },
  10: { name: 'Lunatic', color: '', lunatic: true },
};

/** 等价旧版 ongeki-song-score-ranking.component（成绩排名 offcanvas） */
export function OngekiSongScoreRanking({
  music: selectedMusic,
  open,
  onClose,
}: {
  music: OngekiMusic | null;
  open: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [renderedMusic, setRenderedMusic] = useState<OngekiMusic | null>(selectedMusic);
  const [sheetOpen, setSheetOpen] = useState(open);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const music = selectedMusic ?? renderedMusic;
  const [ranking, setRanking] = useState<Ranking[]>([]);
  const [songData, setSongData] = useState<Record<number, ISongData> | null>(null);
  const [loadingSongData, setLoadingSongData] = useState(true);
  const [bossCard, setBossCard] = useState<OngekiCard | null>(null);
  const [activeTab, setActiveTab] = useState<number>(3);

  useEffect(() => {
    if (selectedMusic) setRenderedMusic(selectedMusic);
  }, [selectedMusic]);

  useEffect(() => {
    if (open) {
      if (closeTimerRef.current) {
        clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
      setSheetOpen(true);
    } else {
      setSheetOpen(false);
    }
  }, [open]);

  useEffect(
    () => () => {
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    },
    [],
  );

  function requestClose() {
    if (closeTimerRef.current) return;
    setSheetOpen(false);
    closeTimerRef.current = setTimeout(() => {
      closeTimerRef.current = null;
      onClose();
    }, SHEET_EXIT_DURATION_MS);
  }

  useEffect(() => {
    if (!music || !open) return;
    let active = true;
    setSongData(null);
    setRanking([]);
    setBossCard(null);
    setLoadingSongData(true);
    setActiveTab(isLunatic(music) ? 10 : 3);

    void dbGetByKey<OngekiCard>('ongekiCard', music.bossCardId).then((x) => {
      if (active && x) setBossCard(x);
    });

    const aimeId = String(getCurrentUser()?.defaultCard?.extId ?? '');
    void api
      .get(`api/game/ongeki/song/${music.id}`, { aimeId })
      .then((res) => {
        if (!active) return;
        const data: Record<number, ISongData> = {};
        for (const d of res ?? []) {
          data[d.level] = d;
        }
        setSongData(data);
        setLoadingSongData(false);
      })
      .catch(() => {
        if (!active) return;
        notice(t('Common.FailedToLoad'), 'danger');
        setLoadingSongData(false);
      });

    void api
      .get('api/game/ongeki/musicScoreRanking', {
        musicId: music.id,
        level: isLunatic(music) ? 10 : 3,
      })
      .then((res) => {
        if (active) setRanking(res ?? []);
      });

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [music, open]);

  function handleTabButtonClick(level: number) {
    if (!music) return;
    setActiveTab(level);
    void api
      .get('api/game/ongeki/musicScoreRanking', { musicId: music.id, level })
      .then((res) => setRanking(res ?? []));
  }

  if (!music) return null;
  const lunatic = isLunatic(music);

  const difficultyDetail = (difficulty: number) => {
    const meta = DIFF_META[difficulty];
    const data = songData?.[difficulty];
    return (
      <SongScoreCard
        key={difficulty}
        marker={meta.lunatic ? '' : meta.color}
        headerClassName={meta.lunatic ? 'border border-destructive bg-lunatic text-destructive' : undefined}
        label={`${meta.name} ${toLevelDecimal(getLevelString(music, difficulty))}`}
        playCount={data?.playCount}
        playCountLabel={t('Ongeki.MusicList.SongScoreRanking.PlayCount')}
      >
        <div className="fine-print font-bold">
          {data ? data.techScoreMax : 'No Record'}
        </div>
        {data && (
          <div className="honor flex shrink-0 items-center">
            <img
              className="honor-badge"
              src={assetsHost + `assets/ongeki/gameUi/${toTechHonorSprite(data.techScoreRank)}`}
              alt=""
            />
            {data.isAllBreake ? (
              <img
                className="honor-badge"
                src={assetsHost + 'assets/ongeki/gameUi/UI_SLC_MusicSelect_HornorBadge_AB.webp'}
                alt=""
              />
            ) : data.isFullCombo ? (
              <img
                className="honor-badge"
                src={assetsHost + 'assets/ongeki/gameUi/UI_SLC_MusicSelect_HornorBadge_FC.webp'}
                alt=""
              />
            ) : (
              <img
                className="honor-badge"
                src={assetsHost + 'assets/ongeki/gameUi/UI_SLC_MusicSelect_HornorBadge_None.webp'}
                alt=""
              />
            )}
            <img
              className="honor-badge"
              src={
                assetsHost +
                `assets/ongeki/gameUi/UI_SLC_MusicSelect_HornorBadge_${data.isFullBell ? 'FB' : 'None'}.webp`
              }
              alt=""
            />
          </div>
        )}
      </SongScoreCard>
    );
  };

  const rankingTable = (playerRanking?: { rank: number; playedCount: number }) => (
    <>
      {playerRanking && (
        <div className="callout callout-info my-2 py-2 px-3 fine-print">
          {t('Ongeki.MusicList.SongScoreRanking.RankingInfo', {
            ranking: ordinal(playerRanking.rank),
            total: playerRanking.playedCount,
          })}
        </div>
      )}
      <table className="data-table striped-rows plain-table mb-0">
        <thead>
          <tr>
            <th>No.</th>
            <th>Username</th>
            <th>Score</th>
          </tr>
        </thead>
        <tbody>
          {ranking.map((item, i) => (
            <tr key={i}>
              <td>
                {i === 0 && <img className="medal" src={assetsHost + 'assets/gold-medal.svg'} alt="" />}
                {i === 1 && <img className="medal" src={assetsHost + 'assets/silver-medal.svg'} alt="" />}
                {i === 2 && <img className="medal" src={assetsHost + 'assets/bronze-medal.svg'} alt="" />}
                {i > 2 && <span>{i + 1}</span>}
              </td>
              <td>{fullWidth(item.username)}</td>
              <td>{item.score}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );

  const tabs = lunatic ? [10] : [0, 1, 2, 3];
  const tabName: Record<number, string> = { 0: 'BA', 1: 'AD', 2: 'EX', 3: 'MA', 10: 'LUNATIC' };

  return (
    <Sheet
      open={sheetOpen}
      onOpenChange={(v) => {
        if (v) {
          if (closeTimerRef.current) {
            clearTimeout(closeTimerRef.current);
            closeTimerRef.current = null;
          }
          setSheetOpen(true);
        } else {
          requestClose();
        }
      }}
    >
      <SongDetailContent
        className="ongeki-song-score-ranking ongeki-song-score-ranking-sheet"
        overlayClassName="ongeki-song-score-ranking-overlay"
        title={music.name}
        artist={music.artistName}
        genre={music.genre}
        jacket={`${assetsHost}assets/ongeki/jacket/UI_Jacket_${padDigits(music.id, 4)}.webp`}
      >
        {bossCard && (
          <section className="ongeki-boss-section">
            <div className="panel my-2 ongeki-boss-panel">
              <div className="panel-body py-1.5 px-4">
                <div className="ongeki-boss-row flex items-center justify-between gap-3">
                  <span className="fine-print font-semibold">
                    {t('Ongeki.MusicList.SongScoreRanking.Boss')}
                  </span>
                  <div className="flex items-end shrink-0">
                    <img
                      className="boss-img"
                      src={
                        assetsHost +
                        `assets/ongeki/card-icon/UI_Card_Icon_${padDigits(bossCard.id, 6)}_S.webp`
                      }
                      alt=""
                    />
                    <OngekiCardLevel
                      className="boss-level"
                      level={music.bossLevel}
                      attribute={bossCard.attribute ?? ''}
                    />
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {loadingSongData && (
          <div className="py-4 text-center">
            <div className="busy-indicator" role="status">
              <span className="sr-only">Loading...</span>
            </div>
          </div>
        )}
        {!loadingSongData && !songData && (
          <section className="my-2">
            <div className="notice notice-danger" role="alert">
              {t('Common.FailedToLoad')}
            </div>
          </section>
        )}
        {songData && (
          <>
            <section>
              {(lunatic ? [10] : [0, 1, 2, 3]).map((d) => difficultyDetail(d))}
            </section>
            <nav>
              <div className="tab-strip" id="nav-tab" role="tablist">
                {tabs.map((level) => (
                  <button
                    key={level}
                    className={'tab-button' + (activeTab === level ? ' active' : '')}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === level}
                    onClick={() => handleTabButtonClick(level)}
                  >
                    {tabName[level]}
                  </button>
                ))}
              </div>
            </nav>
            <div className="tab-panels">
              <div className="tab-panel active" role="tabpanel">
                {rankingTable(songData[activeTab]?.ranking)}
              </div>
            </div>
          </>
        )}
      </SongDetailContent>
    </Sheet>
  );
}
