import { useTranslation } from 'react-i18next';
import { LiquidPagination } from '@liquefy-ui/react';
import { Pagination as AnimalPagination } from 'animal-island-ui';
import { useTheme } from '@/lib/theme';

type PageMode = 'continuous' | 'ellipsis' | 'compact' | 'jump';

interface PagerProps {
  current: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  mode?: PageMode;
}

// Keep the first and last page visible in game lists. Ongeki's dots link
// to the next hidden page, while the other games use a static separator.
function pageWindow(current: number, totalPages: number, mode: PageMode) {
  const start = Math.max(1, Math.min(current - 3, totalPages - 6));
  const count = Math.min(7, totalPages);
  return Array.from({ length: count }, (_, index) => {
    const page = start + index;
    if (mode !== 'continuous') {
      if (index === 0) return { label: '1', value: 1 };
      if (index === 6) return { label: String(totalPages), value: totalPages };
      if ((index === 1 && start > 1) || (index === 5 && start + 6 < totalPages)) {
        return { label: mode === 'compact' ? '…' : '...', value: mode === 'jump' ? page : null };
      }
    }
    return { label: String(page), value: page };
  });
}

export function PagerItems({ current, totalPages, onPageChange, mode = 'continuous' }: PagerProps) {
  const { t } = useTranslation();
  const pages = pageWindow(current, totalPages, mode);

  return (
    <>
      <li className={current <= 1 ? 'pager-entry disabled' : 'pager-entry'}>
        <button
          type="button"
          className="pager-control"
          aria-label={t('Common.PreviousPage')}
          disabled={current <= 1}
          onClick={() => onPageChange(current - 1)}
        >
          &nbsp;&lt;&nbsp;
        </button>
      </li>
      {pages.map(({ label, value }, index) => (
        <li key={value ?? `gap-${index}`} className={value === current ? 'pager-entry active' : 'pager-entry'}>
          {value === null ? (
            <span className="pager-control">{label}</span>
          ) : (
            <button
              type="button"
              className="pager-control"
              aria-current={value === current ? 'page' : undefined}
              aria-label={label === '...' ? String(value) : undefined}
              onClick={() => value !== current && onPageChange(value)}
            >
              {label}
            </button>
          )}
        </li>
      ))}
      <li className={current >= totalPages ? 'pager-entry disabled' : 'pager-entry'}>
        <button
          type="button"
          className="pager-control"
          aria-label={t('Common.NextPage')}
          disabled={current >= totalPages}
          onClick={() => onPageChange(current + 1)}
        >
          &nbsp;&gt;&nbsp;
        </button>
      </li>
    </>
  );
}

export function Pagination({
  current,
  pageSize,
  totalItems,
  onPageChange,
  size = 'sm',
}: {
  current: number;
  pageSize: number;
  totalItems: number;
  onPageChange: (page: number) => void;
  size?: 'sm' | 'md';
}) {
  const { family } = useTheme();
  const totalPages = Math.ceil(totalItems / pageSize);

  if (totalPages <= 1) return null;

  if (family === 'liquefy') {
    return (
      <div key={current} className="pagination-view-transition" data-pagination-page={current}>
        <LiquidPagination
          className={`liquefy-pagination liquefy-pagination--${size}`}
          count={totalPages}
          page={Math.min(totalPages, Math.max(1, current))}
          siblingCount={3}
          onPageChange={onPageChange}
        />
      </div>
    );
  }

  if (family === 'animal-island') {
    return (
      <div key={current} className="pagination-view-transition" data-pagination-page={current}>
        <AnimalPagination
          className={`animal-island-pagination animal-island-pagination--${size}`}
          total={totalItems}
          current={Math.min(totalPages, Math.max(1, current))}
          pageSize={pageSize}
          variant="teal"
          onChange={(page) => onPageChange(page)}
        />
      </div>
    );
  }

  return (
    <ul key={current} data-pagination-page={current} className={`pager${size === 'sm' ? ' pager-compact' : ''} justify-center mb-2`}>
      <PagerItems current={current} totalPages={totalPages} onPageChange={onPageChange} />
    </ul>
  );
}
