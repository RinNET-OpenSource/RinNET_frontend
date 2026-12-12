import type { ComponentProps } from 'react';
import { X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';

type ActionVariant =
  | 'primary' | 'secondary' | 'success' | 'danger' | 'light'
  | 'link' | 'icon' | 'neutral'
  | `outline-${'primary' | 'secondary' | 'success' | 'danger' | 'warning' | 'light'}`;

type ActionProps = ComponentProps<'button'> & {
  variant: ActionVariant;
  size?: 'sm' | 'lg';
};

/** Compact, theme-aware actions for forms, lists and game controls. */
export function ActionButton({ variant, size, className, type = 'button', ...props }: ActionProps) {
  return (
    <button
      type={type}
      className={cn('action', `action-${variant}`, size === 'sm' && 'action-compact', size === 'lg' && 'action-large', className)}
      {...props}
    />
  );
}

export function DismissButton({ className, ...props }: ComponentProps<'button'>) {
  const { t } = useTranslation();
  return (
    <button type="button" aria-label={t('Common.Close')} className={cn('dismiss-button', className)} {...props}>
      <X size="1em" aria-hidden="true" />
    </button>
  );
}
