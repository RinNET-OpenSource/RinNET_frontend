import { SongDetailContent, SongScoreCard } from '@/components/shared/SongDetail';
import { useEffect, useRef, useState } from 'react';
import { Sheet } from '@/components/ui/sheet';
import { api } from '@/lib/api/client';
import { notice } from '@/lib/message';
import { getCurrentUser } from '@/lib/user';
import { assetsHost } from '@/lib/utils';
import type {
  Maimai2Music,
  Maimai2SongRanking,
  Maimai2SongRecord,
} from './models';
import './Maimai2SongDetail.css';

const DIFFICULTIES: Record<number, { color: string; name: string }> = {
  0: { color: 'color-basic', name: 'Basic' },
  1: { color: 'color-advanced', name: 'Advanced' },
  2: { color: 'color-expert', name: 'Expert' },
  3: { color: 'color-master', name: 'Master' },
  4: { color: 'color-remaster', name: 'Re:Master' },
  5: { color: 'color-utage', name: 'UTAGE' },
};

function jacketId(input: number): string {
  return input.toString().slice(-4).padStart(6, '0');
}

function achievement(value: number): string {
  return (value / 10_000).toFixed(4);
}

function totalCombo(detail: Maimai2Music['details'][number]): number {
  if (!detail) return 0;
  return detail.tapCount + detail.holdCount + detail.slideCount + detail.breakCount + detail.touchCount;
}

function imageFallback(event: React.SyntheticEvent<HTMLImageElement>) {
  const fallback = `${assetsHost}assets/mai2/jacket/UI_Jacket_000000.webp`;
  if (event.currentTarget.src !== fallback) event.currentTarget.src = fallback;
}

const SHEET_EXIT_DURATION_MS = 300;

/** Read-only counterpart of the legacy maimai2-song-detail offcanvas. */
export function Maimai2SongDetail({
  music: selectedMusic,
  open,
  onClose,
}: {
  music: Maimai2Music | null;
  open: boolean;
  onClose: () => void;
}) {
  const [renderedMusic, setRenderedMusic] = useState<Maimai2Music | null>(selectedMusic);
  const [sheetOpen, setSheetOpen] = useState(open);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const music = selectedMusic ?? renderedMusic;
  const [songData, setSongData] = useState<Record<number, Maimai2SongRecord>>({});
  const [ranking, setRanking] = useState<Maimai2SongRanking[]>([]);
  const [currentDiffTab, setCurrentDiffTab] = useState(3);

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
    const isUtage = music.musicId > 100_000;
    const initialLevel = isUtage ? 0 : 3;
    setCurrentDiffTab(initialLevel);
    setSongData({});
    setRanking([]);

    const aimeId = String(getCurrentUser()?.defaultCard?.extId ?? '');
    void api
      .get(`api/game/maimai2/song/${music.musicId}`, { aimeId })
      .then((response) => {
        if (!active) return;
        const records: Record<number, Maimai2SongRecord> = {};
        for (const raw of (response ?? []) as Maimai2SongRecord[]) {
          const detail = music.details[raw.level];
          const record = {
            ...raw,
            musicDetail: detail ?? undefined,
            totalCombo: totalCombo(detail),
          };
          records[raw.level] = record;
          if (isUtage && raw.level === 0) records[5] = record;
        }
        setSongData(records);
      })
      .catch((error) => active && notice(String(error)));

    void api
      .get('api/game/maimai2/musicScoreRanking', { musicId: music.musicId, level: 3 })
      .then(async (response) => {
        if (!active) return;
        let rows = (response ?? []) as Maimai2SongRanking[];
        if (rows.length === 0) {
          rows = (await api.get('api/game/maimai2/musicScoreRanking', {
            musicId: music.musicId,
            level: 0,
          })) as Maimai2SongRanking[];
        }
        if (active) setRanking(rows ?? []);
      })
      .catch((error) => active && notice(String(error)));

    return () => {
      active = false;
    };
  }, [music, open]);

  if (!music) return null;

  const isUtage = music.musicId > 100_000;
  const displayDifficulties = isUtage
    ? [5]
    : music.details[4]
      ? [0, 1, 2, 3, 4]
      : [0, 1, 2, 3];
  const tabs = isUtage
    ? [{ label: 'UTAGE', level: 0 }]
    : [
        { label: 'BA', level: 0 },
        { label: 'AD', level: 1 },
        { label: 'EX', level: 2 },
        { label: 'MA', level: 3 },
        ...(music.details[4] ? [{ label: 'Re:M', level: 4 }] : []),
      ];
  const selectedDetail = music.details[currentDiffTab];
  const jacket = `${assetsHost}assets/mai2/jacket/UI_Jacket_${jacketId(music.musicId)}.webp`;

  function selectDifficulty(level: number) {
    setCurrentDiffTab(level);
    void api
      .get('api/game/maimai2/musicScoreRanking', { musicId: music!.musicId, level })
      .then((response) => setRanking((response ?? []) as Maimai2SongRanking[]))
      .catch((error) => notice(String(error)));
  }

  return (
    <Sheet
      open={sheetOpen}
      onOpenChange={(value) => {
        if (value) {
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
        className="maimai2-song-detail"
        overlayClassName="maimai2-song-detail-overlay"
        title={music.name}
        artist={music.artistName}
        jacket={jacket}
        onImageError={imageFallback}
      >
          <section>
            {displayDifficulties.map((difficulty) => {
              const meta = DIFFICULTIES[difficulty];
              const sourceLevel = isUtage ? 0 : difficulty;
              const detail = music.details[sourceLevel];
              const record = songData[difficulty];
              return (
                <SongScoreCard
                  key={difficulty}
                  marker={difficulty === 5 ? undefined : meta.color}
                  label={(
                    <span className={difficulty === 5 ? 'font-bold color-utage' : undefined}>
                      {meta.name} {detail ? detail.levelDecimal / 10 : 0}
                    </span>
                  )}
                  playCount={record?.playCount}
                >
                  <div className="fine-print">
                    {record ? (
                      <div className="flex flex-col">
                        <div className="achievement-main text-base fine-print font-bold">
                          {achievement(record.achievement)}%
                        </div>
                        <div className="dx-score text-muted-foreground">
                          <span className="me-1">DXScore:</span>
                          <span>
                            {record.deluxscoreMax} / {record.totalCombo * 3}
                          </span>
                        </div>
                      </div>
                    ) : (
                      <span className="font-bold">No Record</span>
                    )}
                  </div>
                </SongScoreCard>
              );
            })}
          </section>

          <nav>
            <div className="tab-strip" role="tablist">
              {tabs.map((tab) => (
                <button
                  className={`tab-button${currentDiffTab === tab.level ? ' active' : ''}`}
                  type="button"
                  role="tab"
                  aria-selected={currentDiffTab === tab.level}
                  key={tab.level}
                  onClick={() => selectDifficulty(tab.level)}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </nav>

          <div className="tab-panels">
            <div className="tab-panel active" role="tabpanel">
              {selectedDetail && (
                <div className="panel mt-2 mb-2 fine-print">
                  <div className="panel-header py-1">
                    {selectedDetail.noteDesigner && (
                      <>
                        <span>Notes Designer:</span>
                        <span className="font-normal">{selectedDetail.noteDesigner}</span>
                      </>
                    )}
                    {selectedDetail.utageComment && (
                      <>
                        <span>Comment:</span>
                        <span className="font-normal">{selectedDetail.utageComment}</span>
                      </>
                    )}
                  </div>
                  <div className="panel-body p-0">
                    <table className="data-table detail-table striped-columns grid-lines table-fixed dense-table mb-0">
                      <thead>
                        <tr>
                          <th>Tap</th>
                          <th>Hold</th>
                          <th>Slide</th>
                          {selectedDetail.touchCount !== 0 && <th>Touch</th>}
                          <th>Break</th>
                        </tr>
                      </thead>
                      <tbody className="fine-print">
                        <tr>
                          <td>{selectedDetail.tapCount}</td>
                          <td>{selectedDetail.holdCount}</td>
                          <td>{selectedDetail.slideCount}</td>
                          {selectedDetail.touchCount !== 0 && (
                            <td>{selectedDetail.touchCount}</td>
                          )}
                          <td>{selectedDetail.breakCount}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              <br />
              {ranking.length > 0 && (
                <table className="data-table striped-rows plain-table">
                  <thead>
                    <tr>
                      <th>No.</th>
                      <th>Username</th>
                      <th>Achievement</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ranking.map((item, index) => (
                      <tr key={`${item.username}-${index}`}>
                        <td>
                          {index < 3 ? (
                            <img
                              className="medal"
                              src={`${assetsHost}assets/${['gold', 'silver', 'bronze'][index]}-medal.svg`}
                              alt=""
                            />
                          ) : (
                            <span>{index + 1}</span>
                          )}
                        </td>
                        <td>{item.username}</td>
                        <td>{achievement(item.score)}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
      </SongDetailContent>
    </Sheet>
  );
}
