import { ChevronDown, ChevronUp, Minus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { api } from '@/lib/api/client';
import { assetsHost, enableImages } from '@/lib/utils';
import { padDigits } from '@/lib/format';
import { OngekiSongScoreRanking } from './OngekiSongScoreRanking';
import type { OngekiGameRanking, OngekiMusic } from './models';
import './ranking.css';

/** 等价旧版 ongeki-music-ranking.component */
export function OngekiMusicRankingPage() {
  const { t } = useTranslation();
  const [rankings, setRankings] = useState<OngekiGameRanking[]>([]);
  const [detailMusic, setDetailMusic] = useState<OngekiMusic | null>(null);

  useEffect(() => {
    void api.get('api/game/ongeki/data/musicRanking').then((data) => setRankings(data ?? []));
  }, []);

  return (
    <div className="content">
      <h1 className="page-heading">{t('Ongeki.MusicRankingPage.Title')}</h1>

      <table className="data-table highlight-rows">
        <colgroup>
          <col style={{ width: '2rem' }} />
          <col style={{ width: 'auto' }} />
          <col style={{ width: 'min-content' }} />
        </colgroup>
        <tbody>
          {rankings.map((item, i) => (
            <tr
              className="ranking-row"
              key={i}
              onClick={() => item.music && setDetailMusic(item.music)}
            >
              <th className="text-end" scope="row">
                {i === 0 && <img className="medal" src={assetsHost + 'assets/gold-medal.svg'} alt="" />}
                {i === 1 && <img className="medal" src={assetsHost + 'assets/silver-medal.svg'} alt="" />}
                {i === 2 && <img className="medal" src={assetsHost + 'assets/bronze-medal.svg'} alt="" />}
                {i > 2 && <span className="ranking-text">{item.ranking}.</span>}
              </th>
              <td>
                <div className="flow-row items-center [--gutter:0.5rem]">
                  <div className="w-auto">
                    {enableImages && (
                      <img
                        className={
                          'ranking-item-icon' +
                          (i === 0 ? ' ranking-item-icon-xl' : i === 1 || i === 2 ? ' ranking-item-icon-lg' : '')
                        }
                        src={
                          assetsHost +
                          `assets/ongeki/jacket/UI_Jacket_${padDigits(item.music?.id ?? 0, 4)}.webp`
                        }
                        alt=""
                      />
                    )}
                  </div>
                  <div className={'min-w-0 flex-1 truncate' + (i <= 2 ? ' font-bold' : '')}>
                    {item.music?.name ?? '？？？'}
                  </div>
                </div>
              </td>
              <td className="truncate text-end">
                <div className="flex items-center justify-end gap-2">
                  {item.playCount}
                  {item.state === 1 && <ChevronUp size="1em" style={{ color: 'deepskyblue' }} />}
                  {item.state === -1 && <ChevronDown size="1em" style={{ color: 'red' }} />}
                  {item.state === 0 && <Minus size="1em" />}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <OngekiSongScoreRanking
        music={detailMusic}
        open={!!detailMusic}
        onClose={() => setDetailMusic(null)}
      />
    </div>
  );
}
