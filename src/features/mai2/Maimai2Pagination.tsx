import { Pagination, PagerItems } from '@/components/shared/Pagination';
import { useTheme } from '@/lib/theme';

export function Maimai2Pagination({
  current,
  pageSize,
  totalItems,
  onPageChange,
}: {
  current: number;
  pageSize: number;
  totalItems: number;
  onPageChange: (page: number) => void;
}) {
  const { family } = useTheme();
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));

  if (family === 'animal-island') {
    return (
      <Pagination
        current={Math.min(Math.max(current, 1), totalPages)}
        pageSize={pageSize}
        totalItems={totalItems}
        onPageChange={onPageChange}
      />
    );
  }

  return (
    <ul key={current} data-pagination-page={current} className="pager pager-compact justify-center mb-2 select-none">
      <PagerItems current={current} totalPages={totalPages} onPageChange={onPageChange} mode="compact" />
    </ul>
  );
}
