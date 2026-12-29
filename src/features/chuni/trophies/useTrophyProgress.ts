import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import { dbGetAll } from '@/lib/db/db';
import { preloadStates } from '@/lib/db/preload';
import { useStore } from '@/lib/store';
import type { ChuniV2Song } from '../song-models';
import type { ChuniV2MasterItem } from '../userbox-models';
import { buildCatalog } from './catalog';
import { calculateGroup, readOwned, readScores, unwrap } from './progress';

async function loadPlayer(aimeId: string) {
  // Keep only per-chart bests and trophy IDs in memory, never the account export.
  const payload = unwrap(await api.get('api/game/chuni/v2/export', { aimeId }));
  const scores = readScores(payload);
  if (payload && typeof payload === 'object' && 'userItemList' in payload) {
    const items = payload.userItemList;
    if (Array.isArray(items) && items.every((item) => item?.itemKind != null)) {
      const owned = readOwned(items.filter((item) => Number(item.itemKind) === 3));
      if (owned) return { scores, owned };
    }
  }
  const owned = await api
    .get('api/game/chuni/v2/item/3', { aimeId })
    .then(readOwned, () => undefined);
  return { scores, owned };
}

export function useTrophyProgress(aimeId: string) {
  const { chusanMusic, chusanTrophy } = useStore(preloadStates);
  const ready = chusanMusic === 'OK' && (chusanTrophy === 'OK' || chusanTrophy === 'Error');
  const catalog = useQuery({
    queryKey: ['chuni-trophy-catalog', chusanMusic, chusanTrophy],
    enabled: !!aimeId && ready,
    staleTime: Infinity,
    retry: false,
    queryFn: async () => {
      const [songs, trophies] = await Promise.all([
        dbGetAll<ChuniV2Song>('chusanMusic'),
        dbGetAll<ChuniV2MasterItem>('chusanTrophy'),
      ]);
      if (!songs.length) throw new Error('Empty music catalog');
      return buildCatalog(songs, trophies);
    },
  });
  const player = useQuery({
    queryKey: ['chuni-trophy-progress', aimeId],
    enabled: !!aimeId && !!catalog.data,
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
    queryFn: () => loadPlayer(aimeId),
  });
  const groups = useMemo(() => {
    const result = player.data;
    return (
      result && catalog.data?.map((group) => calculateGroup(group, result.scores, result.owned))
    );
  }, [player.data, catalog.data]);

  return {
    groups,
    catalogError: chusanMusic === 'Error' || catalog.isError,
    error: player.isError,
    refreshing: player.isFetching || catalog.isFetching,
    refresh: () => player.refetch(),
  };
}
