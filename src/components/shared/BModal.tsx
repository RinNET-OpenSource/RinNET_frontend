import { useId, useLayoutEffect, type ReactNode } from 'react';
import { LiquidDialog } from '@liquefy-ui/react';
import { Modal as AnimalModal } from 'animal-island-ui';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { useTheme } from '@/lib/theme';
import { useTranslation } from 'react-i18next';

/** Bootstrap 观感的模态框（modal-header/title/body 结构，等价旧版 NgbModal） */
export function BModal({
  open,
  onClose,
  title,
  children,
  className = '',
  overlayClassName,
  scrollable = false,
  wide = false,
}: {
  className?: string;
  open: boolean;
  overlayClassName?: string;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  scrollable?: boolean;
  wide?: boolean;
}) {
  const { t } = useTranslation();
  const { family } = useTheme();
  const dialogId = useId();
  const overlayClasses = overlayClassName?.split(/\s+/).filter(Boolean) ?? [];
  const resolvedTitle = title ?? t('AnnouncementsPage.Announcement');

  useLayoutEffect(() => {
    if (family !== 'liquefy' || !open || overlayClasses.length === 0) return;

    const dialog = document.querySelector<HTMLElement>(`[data-bmodal-id="${dialogId}"]`);
    const backdrop = dialog?.previousElementSibling;
    if (!backdrop) return;

    backdrop.classList.add(...overlayClasses);
    return () => backdrop.classList.remove(...overlayClasses);
  }, [dialogId, family, open, overlayClasses.join(' ')]);

  if (family === 'liquefy') {
    return (
      <LiquidDialog
        open={open}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) onClose();
        }}
        closeLabel={t('Common.Close')}
        data-bmodal-id={dialogId}
        title={resolvedTitle}
        className={
          'liquefy-modal' +
          (wide ? ' liquefy-modal--wide' : '') +
          (scrollable ? ' liquefy-modal--scrollable' : '') +
          (className ? ` ${className}` : '')
        }
      >
        <div className={scrollable ? 'overflow-y-auto' : undefined}>{children}</div>
      </LiquidDialog>
    );
  }

  if (family === 'animal-island') {
    return (
      <AnimalModal
        open={open}
        onClose={onClose}
        title={resolvedTitle}
        width={wide ? 'min(820px, calc(100vw - 2rem))' : 'min(520px, calc(100vw - 2rem))'}
        footer={null}
        typewriter={false}
        className={
          'animal-island-modal' +
          (wide ? ' animal-island-modal--wide' : '') +
          (scrollable ? ' animal-island-modal--scrollable' : '') +
          (className ? ` ${className}` : '')
        }
      >
        <div className={scrollable ? 'animal-island-modal__scroll overflow-y-auto' : undefined}>
          {children}
        </div>
      </AnimalModal>
    );
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent
        showCloseButton={false}
        overlayClassName={overlayClassName}
        aria-describedby={undefined}
        className={
          'compat-modal bg-popover border border-border rounded-[0.5rem] shadow-md p-0 gap-0 text-popover-foreground text-sm sm:max-w-[500px]' +
          (wide ? ' compat-lg' : '') +
          (scrollable ? ' compat-scrollable' : '') +
          (className ? ` ${className}` : '')
        }
      >
        <div className="modal-header">
          <DialogTitle asChild unstyled>
            <h4 className="modal-title">{resolvedTitle}</h4>
          </DialogTitle>
          <button
            type="button"
            className="btn-close shadow-none"
            aria-label={family === 'ba' ? t('Common.Close') : 'Close'}
            onClick={onClose}
          />
        </div>
        <div className={'modal-body small' + (scrollable ? ' overflow-y-auto' : '')}>{children}</div>
      </DialogContent>
    </Dialog>
  );
}
