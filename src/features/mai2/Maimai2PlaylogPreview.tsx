import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ActionButton } from '@/components/shared/Actions';
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { assetsHost } from '@/lib/utils';
import { PlaylogImage } from './PlaylogImage';
import type { Maimai2Playlog } from './models';
import { combos, syncs, dxStars, isUtage, jacketUrl, judgments, placementLabel, scoreRanks } from './playlog';
import './Maimai2PlaylogPreview.css';

const difficulties = ['basic', 'advanced', 'expert', 'master', 'remaster'];
const grades = ['CRITICAL PERFECT', 'PERFECT', 'GREAT', 'GOOD', 'MISS'];
// CiRCLE PLUS rating plates: https://info-maimai.sega.jp/8674/
const ratingFrames = [
  [16000, 'rainbow_kiwami'], [15000, 'rainbow'], [14500, 'platinum'], [14000, 'gold'],
  [13000, 'silver'], [12000, 'bronze'],
  [10000, 'purple'], [7000, 'red'], [4000, 'orange'], [2000, 'green'], [1000, 'blue'],
] as const;
const playTime = new Intl.DateTimeFormat('ja-JP', {
  year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

function difficulty(level: number, musicId: number) {
  return isUtage(level, musicId) ? 'utage' : difficulties[level];
}

// Use only known static image names. Fall back to labels if remote artwork is unavailable.
function Art({ name, alt, className }: { name: string; alt?: string; className?: string }) {
  return <PlaylogImage src={`${assetsHost}assets/mai2/playlog-preview/${name}.png`} alt={alt} className={className} />;
}

function Result({ item }: { item: Maimai2Playlog }) {
  const diff = difficulty(item.level, item.musicId);
  const utage = diff === 'utage';
  const chart = item.songInfo?.details?.[utage ? 0 : item.level];
  const level = chart?.levelDecimal;
  const kind = item.musicId >= 10_000 ? 'dx' : 'standard';
  const time = new Date(item.userPlayDate || item.playDate || '');
  const [whole, fraction] = (item.achievement / 10_000).toFixed(4).split('.');
  const rank = scoreRanks[item.scoreRank];
  const stars = dxStars(item);
  const [combo, comboLabel] = combos[item.comboStatus] ?? combos[0];
  const [sync, syncLabel] = syncs[item.syncStatus] ?? syncs[0];
  const placement = placementLabel(item);

  return (
    <>
      <div className="log-track" data-diff={diff}>
        {diff && <Art name={`diff_${diff}`} alt={diff === 'remaster' ? 'Re:MASTER' : diff.toUpperCase()} />}
        {utage && (
          <span className="log-utage">
            <Art name="music_utage" />
            <span>{chart?.utageKanji || item.songInfo?.name?.match(/^\[(.)\]/)?.[1] || '宴'}</span>
          </span>
        )}
        <div>
          <Art name="info_base_01" />
          <strong>{`TRACK ${String(item.trackNo).padStart(2, '0')}`}</strong>
          {Number.isNaN(time.getTime()) ? '―' : playTime.format(time)}
        </div>
      </div>
      <div className="log-result" data-diff={diff}>
        <div className="log-song">{item.songInfo?.name ?? `musicId:${item.musicId}`}</div>
        <div className="log-level">
          <Art name="back_music_level" />
          <span>{level ? `${Math.floor(level / 10)}${level % 10 >= 6 ? '+' : ''}${utage ? '?' : ''}` : '―'}</span>
        </div>
        <div className="log-overview">
          <div className="log-jacket">
            <PlaylogImage src={jacketUrl(item.musicId)} fallback="NO IMAGE" />
          </div>
          {!utage && <Art className="log-kind" name={`music_${kind}`} alt={kind === 'dx' ? 'でらっくす' : 'スタンダード'} />}
          <div className="log-results">
            <div className="log-label"><Art name="playlog/achievement" alt="ACHIEVEMENT" /></div>
            {item.isAchieveNewRecord && <Art className="log-new" name="playlog/newrecord" alt="NEW RECORD" />}
            <div className="log-achievement">{whole}<span>{`.${fraction}%`}</span></div>
            {rank && <Art className="log-rank" name={`playlog/${rank.toLowerCase().replace('+', 'plus')}`} alt={rank} />}
            <Art className="log-divider" name="line_02" />
            <div className="log-awards">
              <div className="log-score">
                <Art name="playlog/deluxscore" alt="でらっくスコア" />
                {item.isDeluxscoreNewRecord && <Art className="log-new" name="playlog/newrecord" alt="NEW RECORD" />}
                {`${item.deluxscore.toLocaleString('ja-JP')} / ${(item.totalCombo * 3).toLocaleString('ja-JP')}`}
                {stars > 0 && <Art className="log-stars" name={`playlog/dxstar_${stars}`} alt={'★'.repeat(stars)} />}
              </div>
              <Art className="log-medal" name={`playlog/${combo}`} alt={comboLabel} />
              <Art className="log-medal" name={`playlog/${sync}`} alt={syncLabel} />
              {item.playerNum > 1 && placement && <Art className="log-place" name={`playlog/${placement}`} alt={placement} />}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

function TourMembers({ item }: { item: Maimai2Playlog }) {
  const members = ([1, 2, 3, 4, 5] as const).filter((slot) => item[`characterId${slot}`]);
  if (members.length === 0) return null;

  return (
    <div className="log-tour">
      <Art className="log-tour-line" name="line_01" />
      <Art name="playlog/character" alt="つあーメンバー" />
      <div className="log-members">
        {members.map((slot) => {
          const id = item[`characterId${slot}`];
          const level = item[`characterLevel${slot}`];
          const awakening = item[`characterAwakening${slot}`];
          return (
            <div className="log-member" key={slot}>
              <Art className="log-portrait-frame" name="playlog/back_character" />
              <div className="log-portrait-anchor">
                <div className="log-portrait">
                  <PlaylogImage
                    src={`${assetsHost}assets/mai2/chara/UI_Chara_${String(id).padStart(6, '0')}.webp`}
                    alt={`#${id}`}
                  />
                </div>
              </div>
              {awakening != null && (
                <div className="log-awakening">
                  <Art name="reborn_star_base_01" alt="★" />
                  <span>{awakening}</span>
                </div>
              )}
              {level != null && <div className="log-member-level">{`Lv${level}`}</div>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Details({ item }: { item: Maimai2Playlog }) {
  const delta = item.afterRating - item.beforeRating;
  const frame = ratingFrames.find(([minimum]) => item.afterRating >= minimum)?.[1] ?? 'normal';
  return (
    <div className="log-details">
      <div className="log-heading">
        <Art name="playlog/detail" alt="詳細" />
        {item.isFastLateDisp !== false && (
          <div className="log-timing">
            <span><Art name="playlog/fast" alt="FAST" />{item.fastCount}</span>
            <span><Art name="playlog/late" alt="LATE" />{item.lateCount}</span>
          </div>
        )}
      </div>
      <div className="log-breakdown">
        <table>
          <thead>
            <tr>
              <th />
              {grades.map((grade) => (
                <th key={grade} scope="col"><Art name={`playlog/${grade.toLowerCase().replace(' ', '')}`} alt={grade} /></th>
              ))}
            </tr>
          </thead>
          <tbody>
            {judgments(item).map(([label, present, ...counts]) => (
              <tr key={label}>
                <th scope="row"><Art name={`playlog/${label.toLowerCase()}`} alt={label} /></th>
                {counts.map((count, index) => <td key={index}>{present === false ? '' : count}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
        <div className="log-rating">
          <Art name={`rating_base_${frame}`} alt="RATING" />
          <span className="log-rating-value">{item.afterRating}</span>
          <Art className="log-rating-change" name={`playlog/rating_${delta > 0 ? 'up' : delta < 0 ? 'down' : 'keep'}`} />
          <div>{`(${delta >= 0 ? '+' : ''}${delta})`}</div>
        </div>
      </div>
      <div className="log-max">
        <div className="log-score"><Art name="playlog/maxcombo" alt="MAX COMBO" />{`${item.maxCombo}/${item.totalCombo}`}</div>
        <div className="log-score">
          <Art name="playlog/maxsync" alt="MAX SYNC" />
          {item.playerNum > 1 ? `${item.maxSync}/${item.totalSync}` : '―'}
        </div>
      </div>
      <TourMembers item={item} />
    </div>
  );
}

function ToggleRow({ label, children }: { label: string; children: ReactNode }) {
  const [hidden, setHidden] = useState(false);
  return (
    <div className="log-toggle">
      <div style={{ visibility: hidden ? 'hidden' : 'visible' }}>{children}</div>
      <button type="button" aria-label={label} aria-pressed={!hidden} onClick={() => setHidden(!hidden)}>
        <Art name={hidden ? 'btn_on' : 'btn_off'} alt={hidden ? 'ON' : 'OFF'} />
      </button>
    </div>
  );
}

function Playlog({ item }: { item: Maimai2Playlog }) {
  const players = [
    [item.playedUserName1, item.playedMusicLevel1],
    [item.playedUserName2, item.playedMusicLevel2],
    [item.playedUserName3, item.playedMusicLevel3],
  ] as const;

  return (
    <div className="log-frame">
      <div className="mai2-playlog" lang="ja">
        <Art className="log-background" name="back_base" />
        <Art className="log-title" name="title_playlog" alt="プレイ履歴" />
        <Result item={item} />
        <Details item={item} />
        {item.placeName && <ToggleRow label="店舗名の表示">{item.placeName}</ToggleRow>}
        {item.playerNum > 1 && (
          <ToggleRow label="マッチングプレイヤーの表示">
            {players.map(([name, level], index) => {
              const player = index < item.playerNum - 1 ? name : undefined;
              const diff = player ? difficulty(level, item.musicId) : undefined;
              return (
                <div className="log-player" data-diff={diff} key={index}>
                  <div className="log-player-heading">
                    {diff && <Art name={`diff_${diff}`} alt={diff.toUpperCase()} />}
                    <Art name="icon_each" />
                  </div>
                  <div>{player || '―'}</div>
                </div>
              );
            })}
          </ToggleRow>
        )}
      </div>
    </div>
  );
}

export function Maimai2PlaylogPreview({ item }: { item: Maimai2Playlog }) {
  const { t } = useTranslation();
  return (
    <Dialog>
      <DialogTrigger asChild>
        <ActionButton variant="outline-primary" size="sm">{t('Maimai2.RecentPage.GenerateReplica')}</ActionButton>
      </DialogTrigger>
      <DialogContent className="mai2-preview-dialog" aria-describedby={undefined}>
        <DialogTitle className="sr-only">{t('Maimai2.RecentPage.GenerateReplica')}</DialogTitle>
        <Playlog item={item} />
      </DialogContent>
    </Dialog>
  );
}
