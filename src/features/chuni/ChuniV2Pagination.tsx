import { Pagination, PagerItems } from '@/components/shared/Pagination';
import { useTheme } from '@/lib/theme';

export function ChuniV2Pagination({
  current,
  listClassName = 'pager pager-compact justify-center m-0',
  pageSize,
  totalItems,
  onPageChange,
}: {
  current: number;
  listClassName?: string;
  pageSize: number;
  totalItems: number;
  onPageChange: (page: number) => void;
}) {
  const { family } = useTheme();
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const normalizedCurrent = Math.min(Math.max(current, 1), totalPages);

  if (family === 'animal-island') {
    return (
      <Pagination
        current={normalizedCurrent}
        pageSize={pageSize}
        totalItems={totalItems}
        onPageChange={onPageChange}
      />
    );
  }

  return (
    <div key={normalizedCurrent} className="select-none inline-block pagination-view-transition" data-pagination-page={normalizedCurrent} style={{ cursor: 'default' }}>
      <ul className={listClassName}>
        <PagerItems current={normalizedCurrent} totalPages={totalPages} onPageChange={onPageChange} mode="ellipsis" />
      </ul>
    </div>
  );
}
