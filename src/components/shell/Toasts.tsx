import { useEffect } from 'react';
import { LiquidAlert } from '@liquefy-ui/react';
import { Card as AnimalCard } from 'animal-island-ui';
import { toastStore, removeToast, type Toast } from '@/lib/message';
import { useStore } from '@/lib/store';
import { useTheme } from '@/lib/theme';

function ToastItem({ toast }: { toast: Toast }) {
  const { family } = useTheme();

  useEffect(() => {
    const timer = setTimeout(() => removeToast(toast), 5000);
    return () => clearTimeout(timer);
  }, [toast]);

  const tone = toast.tone ?? 'info';
  if (family === 'animal-island') {
    return (
      <AnimalCard
        className={`animal-island-toast animal-island-toast--${tone}`}
        role="alert"
        pattern="default"
      >
        {toast.text}
      </AnimalCard>
    );
  }

  if (family === 'liquefy') {
    return (
      <LiquidAlert
        className="pointer-events-auto liquefy-toast w-[min(34rem,calc(100vw-1.2rem))] max-w-full"
        severity={tone}
        onClose={() => removeToast(toast)}
      >
        {toast.text}
      </LiquidAlert>
    );
  }

  const colorClass = toast.tone
    ? `tone-${toast.tone}`
    : 'bg-popover text-popover-foreground border border-border';

  return (
    <div
      className={`shell-toast pointer-events-auto w-[350px] max-w-full rounded-md shadow-(--ui-shadow) ${family === 'ba' ? '' : colorClass}`}
      data-tone={tone}
      style={{ wordBreak: 'break-word' }}
    >
      <div className="p-4 text-[0.875rem]">{toast.text}</div>
    </div>
  );
}

/** 等价旧版 toasts-container.component.tsx：固定右上（navbar 下方），z-1200 */
export function Toasts() {
  const toasts = useStore(toastStore);
  const { family } = useTheme();
  return (
    <div
      aria-live="polite"
      aria-atomic="true"
      className="pointer-events-none fixed end-0 top-0 z-[1200] flex flex-col gap-2 p-4"
      style={{ marginTop: family === 'liquefy' ? '4.35rem' : family === 'animal-island' ? '4.75rem' : '3.6rem' }}
    >
      {toasts.map((t) => (
        <ToastItem key={t.id} toast={t} />
      ))}
    </div>
  );
}
