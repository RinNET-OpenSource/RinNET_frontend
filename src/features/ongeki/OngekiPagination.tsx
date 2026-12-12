import { useEffect } from 'react';
import { Pagination, PagerItems } from '@/components/shared/Pagination';
import { useTheme } from '@/lib/theme';

export function OngekiPagination({
  current,
  marginClassName = 'mb-2',
  pageSize,
  totalItems,
  onPageChange,
}: {
  current: number;
  marginClassName?: string;
  pageSize: number;
  totalItems: number;
  onPageChange: (page: number) => void;
}) {
  const { family } = useTheme();
  const totalPages = Math.max(Math.ceil(totalItems / pageSize), 1);
  const normalizedCurrent = Math.min(Math.max(current, 1), totalPages);

  useEffect(() => {
    if (totalItems > 0 && current !== normalizedCurrent) onPageChange(normalizedCurrent);
  }, [current, normalizedCurrent, onPageChange, totalItems]);

  if (family === 'animal-island') {
    return (
      <div className={marginClassName}>
        <Pagination
          current={normalizedCurrent}
          pageSize={pageSize}
          totalItems={totalItems}
          onPageChange={onPageChange}
        />
      </div>
    );
  }

  return (
    <div key={normalizedCurrent} className="flex select-none pagination-view-transition" data-pagination-page={normalizedCurrent} style={{ cursor: 'default' }}>
      <ul className={`pager pager-compact justify-center ${marginClassName}`}>
        <PagerItems current={normalizedCurrent} totalPages={totalPages} onPageChange={onPageChange} mode="jump" />
      </ul>
    </div>
  );
}
