import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '@/lib/api/client';
import { notice } from '@/lib/message';
import type { PlayerPlaylog } from './models';
import { hydratePlaylogs } from './playlog-hydrate';
import { OngekiRecentItem } from './OngekiRecentItem';
import { OngekiPagination } from './OngekiPagination';

/** 等价旧版 ongeki-recent.component（游玩记录，服务端分页） */
export function OngekiRecentPage() {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const currentPage = Number(searchParams.get('page') ?? 1) || 1;

  const [loading, setLoading] = useState(true);
  const [recent, setRecent] = useState<PlayerPlaylog[]>([]);
  const [totalElements, setTotalElements] = useState(0);

  useEffect(() => {
    setLoading(true);
    void api
      .get('api/game/ongeki/recent', { page: currentPage - 1 })
      .then(async (data) => {
        setTotalElements(data.totalElements);
        const content: PlayerPlaylog[] = data.content ?? [];
        setRecent(await hydratePlaylogs(content));
        setLoading(false);
      })
      .catch((error) => {
        notice(String(error));
        setLoading(false);
      });
  }, [currentPage]);

  function pageChanged(page: number) {
    setSearchParams((prev) => {
      const p = new URLSearchParams(prev);
      p.set('page', String(page));
      return p;
    });
    void navigate(`/ongeki/recent?page=${page}`, { replace: false });
  }

  return (
    <div className="content">
      <h1 className="page-heading">{t('Ongeki.RecentPage.Title')}</h1>

      <OngekiPagination
        current={currentPage}
        marginClassName="m-0"
        pageSize={10}
        totalItems={totalElements}
        onPageChange={pageChanged}
      />

      <div className="item-list gap-4 my-4">
        {loading && (
          <div className="panel skeleton-wave select-none" aria-hidden="true">
            <div className="panel-header inline-row gap-2" style={{ padding: 4 }}>
              <div className="media-frame aspect-square" style={{ width: 96, minWidth: 96 }}>
                <span className="absolute skeleton-block" />
              </div>
              <div className="overflow-hidden">
                <div className="truncate font-bold">
                  <span className="skeleton-block" style={{ fontSize: 18, minWidth: 192 }} />
                </div>
                <div className="truncate">
                  <span className="skeleton-block" style={{ fontSize: 12, minWidth: 128 }} />
                </div>
              </div>
            </div>
            <div className="panel-body" style={{ paddingBottom: 0 }}>
              <div className="flow-row items-center">
                <div className="w-full md:w-1/2">
                  <div className="flow-row truncate">
                    <div className="w-1/2 text-end">
                      <div className="skeleton-block" style={{ width: 96, height: 60 }} />
                    </div>
                    <div className="w-1/2 items-center flex">
                      <span className="skeleton-block" style={{ height: 64, width: 64, borderRadius: '50%' }} />
                    </div>
                  </div>
                </div>
                <div className="w-full md:w-1/2">
                  <span className="skeleton-block" style={{ height: 96, width: '100%' }} />
                </div>
              </div>
            </div>
            <div className="panel-footer bg-transparent text-end font-bold">
              <span className="skeleton-block" style={{ width: 175 }} />
            </div>
          </div>
        )}
        {!loading &&
          recent.map((item, i) => (
            <div key={i}>
              <OngekiRecentItem playLog={item} />
            </div>
          ))}
      </div>

      <OngekiPagination
        current={currentPage}
        marginClassName="m-0"
        pageSize={10}
        totalItems={totalElements}
        onPageChange={pageChanged}
      />
      <div className="mb-4" />
    </div>
  );
}
