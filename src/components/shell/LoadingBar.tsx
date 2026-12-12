import { loadingStore } from '@/lib/api/client';
import { Button as AnimalButton } from 'animal-island-ui';
import { useStore } from '@/lib/store';
import { useTheme } from '@/lib/theme';

/** 等价旧版顶部双层不定进度条（任一 HTTP 请求进行中时显示） */
export function LoadingBar({ inNavbar = false }: { inNavbar?: boolean }) {
  const loading = useStore(loadingStore);
  const theme = useTheme();

  if (!loading) return null;

  if (theme.family === 'liquefy') {
    if (!inNavbar) return null;
    return <span className="liquefy-user-spinner" role="status" aria-label="Loading" />;
  }

  if (theme.family === 'animal-island') {
    if (!inNavbar) return null;
    return (
      <AnimalButton
        className="animal-island-loading-pill"
        loading
        aria-label="Loading"
      />
    );
  }

  return (
    <div>
      <div className="meter-track loading-line" style={{ marginTop: '3.6rem' }}>
        <div className="meter-fill indeterminate-front" role="progressbar" />
      </div>
      <div className="meter-track loading-line bg-transparent" style={{ marginTop: '3.6rem' }}>
        <div className="meter-fill indeterminate-back" role="progressbar" />
      </div>
    </div>
  );
}
