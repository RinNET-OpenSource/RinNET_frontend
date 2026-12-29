import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import {
  ChevronDown,
  CircleHelp,
  Crown,
  Flame,
  Gem,
  LayoutGrid,
  Link2,
  ListMusic,
  LockKeyhole,
  Medal,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { ActionButton } from '@/components/shared/Actions';
import { useStore } from '@/lib/store';
import { userStore } from '@/lib/user';
import { DIFFICULTIES, TIERS, type Tier } from './catalog';
import { progressFor, THRESHOLDS, type GroupProgress, type ProgressMode } from './progress';
import { TrophySongs } from './TrophySongs';
import { useTrophyProgress } from './useTrophyProgress';
import './ChuniV2TrophyPage.css';

const icons = { Spirit: Flame, Tribute: Gem, Legend: Crown, Forever: Link2 };
const statusIcons = {
  Owned: Medal,
  Confirmed: ShieldCheck,
  NotOwned: LockKeyhole,
  UnknownOwned: CircleHelp,
};
const translation = { keyPrefix: 'ChuniV2.TrophyPage' };

function Progress({
  group,
  tier,
  mode,
  selected,
  onSelect,
  compact = false,
}: {
  group: GroupProgress;
  tier: Tier;
  mode: ProgressMode;
  selected?: boolean;
  onSelect: () => void;
  compact?: boolean;
}) {
  const { t } = useTranslation(undefined, translation);
  const Icon = icons[tier];
  const { completed, total, unknown, status } = progressFor(group, tier, mode);
  const remaining = total - completed;
  const percent = Math.floor((completed * 1000) / total) / 10;
  const StatusIcon = statusIcons[status];
  const ownership = t(status);
  const name = tier === 'Forever' ? `${group.name} FOREVER` : `${tier} of ${group.name}`;

  return (
    <button
      type="button"
      className={compact ? 'vt-mini' : 'vt-card'}
      data-tier={tier}
      aria-pressed={selected}
      aria-label={`${name} · ${completed}/${total} · ${ownership}`}
      title={unknown ? t('UnknownHint', { charts: unknown }) : ownership}
      onClick={onSelect}
    >
      {!compact && (
        <>
          <span className="vt-plate">
            <span className="vt-emblem">
              <Icon size={21} aria-hidden="true" />
            </span>
            <span className="vt-name">{name}</span>
          </span>
          <span className="vt-rule">
            {t(tier)}
            {(tier === 'Spirit' || tier === 'Tribute') &&
              ` · ${THRESHOLDS[tier].toLocaleString('en-US')}`}
          </span>
        </>
      )}
      <span className="vt-values">
        <strong>{percent}%</strong>
        <span>
          {completed}
          <span className="vt-total"> / {total}</span>
        </span>
      </span>
      <span className="vt-track">
        <span style={{ width: `${percent}%` }} />
      </span>
      {unknown > 0 ? (
        <span className="vt-unverified">
          {t('Unknown')} {unknown}
        </span>
      ) : (
        !compact && (
          <span className="vt-balance" data-complete={remaining === 0}>
            {remaining
              ? t('Left', { charts: remaining })
              : t(mode === 'confirm' ? 'MasterMet' : 'AllMet')}
          </span>
        )
      )}
      <span className="vt-ownership" data-status={status}>
        <StatusIcon aria-hidden="true" />
        {ownership}
      </span>
    </button>
  );
}

function Overview({
  groups,
  mode,
  select,
}: {
  groups: GroupProgress[];
  mode: ProgressMode;
  select: (name: string, tier: Tier) => void;
}) {
  const { t } = useTranslation(undefined, translation);
  const songs = groups.reduce((sum, group) => sum + group.songs.length, 0);
  return (
    <section className="vt-overview">
      <p>
        {t('AllScope', {
          releases: groups.length,
          songs,
          charts: mode === 'confirm' ? songs : songs * DIFFICULTIES.length,
        })}
      </p>
      <div className="vt-grid-head" aria-hidden="true">
        <span>{t('Group')}</span>
        {TIERS.map((tier) => (
          <span key={tier} data-tier={tier}>
            {tier}
          </span>
        ))}
      </div>
      {groups.map((group) => (
        <div className="vt-summary" key={group.name}>
          <strong>{group.name}</strong>
          {TIERS.map((tier) => (
            <Progress
              key={tier}
              compact
              group={group}
              tier={tier}
              mode={mode}
              onSelect={() => select(group.name, tier)}
            />
          ))}
        </div>
      ))}
    </section>
  );
}

// React Router loads the chart roster only when this authenticated page is opened.
export function Component() {
  const { t, i18n } = useTranslation(undefined, translation);
  const user = useStore(userStore);
  const aimeId = String(user?.defaultCard?.extId ?? '');
  const { groups, error, refreshing, refresh, catalogError } = useTrophyProgress(aimeId);
  const [params, setParams] = useSearchParams();
  const pageTop = useRef<HTMLDivElement>(null);
  const overview = params.get('view') === 'all';
  const mode: ProgressMode = params.get('mode') === 'confirm' ? 'confirm' : 'obtain';
  const group = groups?.find((g) => g.name === params.get('release')) ?? groups?.[0];
  const tier = TIERS.find((key) => key === params.get('tier')) ?? TIERS[0];

  function select(release: string, nextTier: Tier, all = false, nextMode = mode) {
    if (overview !== all) pageTop.current?.scrollIntoView({ block: 'start', behavior: 'instant' });
    setParams(
      {
        release,
        tier: nextTier,
        ...(all ? { view: 'all' } : {}),
        ...(nextMode === 'confirm' ? { mode: nextMode } : {}),
      },
      // A card clicked immediately after a mode switch must use the new scope.
      { replace: overview === all, flushSync: true },
    );
  }

  return (
    <div ref={pageTop} className="content vt-page" lang={i18n.language}>
      <div className="vt-heading">
        <h1 className="page-heading">{t('Title')}</h1>
        {aimeId && !catalogError && (
          <ActionButton
            variant="outline-primary"
            size="sm"
            disabled={refreshing || (!error && !groups)}
            onClick={() => void refresh()}
          >
            <RefreshCw className={refreshing ? 'animate-spin' : ''} size={14} /> {t('Refresh')}
          </ActionButton>
        )}
      </div>
      {user && !aimeId ? (
        <p role="status">{t('NoCard')}</p>
      ) : catalogError ? (
        <p className="notice notice-danger" role="alert">
          {t('CatalogFailed')}
        </p>
      ) : error ? (
        <p className="notice notice-danger" role="alert">
          {t('Failed')}
        </p>
      ) : (
        !groups && <p role="status">{t('Loading')}</p>
      )}
      {group && groups && (
        <>
          <div className="vt-switch">
            {!overview && (
              <label className="vt-release">
                <select
                  aria-label={t('Group')}
                  value={group.name}
                  onChange={(e) => select(e.target.value, tier)}
                >
                  {groups.map(({ name }) => (
                    <option key={name}>{name}</option>
                  ))}
                </select>
                <ChevronDown size={19} aria-hidden="true" />
              </label>
            )}
            <div className="vt-modes" role="group" aria-label={t('Mode')}>
              {(['obtain', 'confirm'] as const).map((value) => (
                <button
                  type="button"
                  key={value}
                  aria-pressed={mode === value}
                  onClick={() => select(group.name, tier, overview, value)}
                >
                  {t(value === 'confirm' ? 'Confirm' : 'Obtain')}
                  <small>{value === 'confirm' ? 'MASTER' : 'BAS–MAS'}</small>
                </button>
              ))}
            </div>
            <button
              className="vt-view"
              type="button"
              onClick={() => select(group.name, tier, !overview)}
            >
              {overview ? <ListMusic size={16} /> : <LayoutGrid size={15} />}
              {t(overview ? 'Detail' : 'Overview')}
            </button>
          </div>
          {overview ? (
            <Overview groups={groups} mode={mode} select={select} />
          ) : (
            <>
              <div className="vt-cards">
                {TIERS.map((key) => (
                  <Progress
                    key={key}
                    tier={key}
                    group={group}
                    mode={mode}
                    selected={key === tier}
                    onSelect={() => select(group.name, key)}
                  />
                ))}
              </div>
              <TrophySongs key={`${aimeId}-${group.name}`} group={group} tier={tier} mode={mode} />
            </>
          )}
        </>
      )}
    </div>
  );
}
