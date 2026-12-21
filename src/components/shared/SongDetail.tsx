import type { ComponentProps, CSSProperties, ReactNode } from 'react';
import { Music2, Square } from 'lucide-react';
import { SheetClose, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { DismissButton } from '@/components/shared/Actions';
import { cn, enableImages } from '@/lib/utils';
import '@/styles/song-detail.css';

type SongDetailProps = Pick<ComponentProps<typeof SheetContent>, 'className' | 'overlayClassName' | 'onOpenAutoFocus'> & {
  title: string;
  artist: string;
  jacket: string | undefined;
  imageReferrerPolicy?: ComponentProps<'img'>['referrerPolicy'];
  genre?: string;
  onImageError?: ComponentProps<'img'>['onError'];
  children: ReactNode;
};

/** Keep the close control outside the scroll area in every game. */
export function SongDetailContent({
  title, artist, jacket, genre, onImageError, imageReferrerPolicy, children, className, overlayClassName, onOpenAutoFocus,
}: SongDetailProps) {
  const handleOpenAutoFocus: NonNullable<SongDetailProps['onOpenAutoFocus']> = (event) => {
    if (onOpenAutoFocus) {
      onOpenAutoFocus(event);
      return;
    }
    event.preventDefault();
    if (event.currentTarget instanceof HTMLElement) {
      event.currentTarget.focus({ preventScroll: true });
    }
  };

  return (
    <SheetContent
      side="right"
      showCloseButton={false}
      className={cn('song-detail-surface w-[400px] max-w-full sm:max-w-[400px] gap-0 overflow-hidden p-0', className)}
      overlayClassName={cn('song-detail-overlay', overlayClassName)}
      onOpenAutoFocus={handleOpenAutoFocus}
      aria-describedby={undefined}
    >
      <SheetClose asChild>
        <DismissButton className="song-detail-close" aria-label="Close" />
      </SheetClose>
      <div className="drawer-body">
        <div
          className="music-info-container"
          style={{ '--jacket-img': enableImages && jacket ? `url(${jacket})` : 'none' } as CSSProperties}
        >
          {enableImages &&
            (jacket ? (
              <img
                className="music-img rounded-md"
                referrerPolicy={imageReferrerPolicy}
                src={jacket}
                onError={onImageError}
                alt=""
              />
            ) : (
              <Music2 className="mx-auto my-4" size={42} aria-hidden="true" />
            ))}
          <div className="song-detail-hero-copy wrap-anywhere">
            <SheetTitle unstyled asChild>
              <h5 className="music-title panel-title mb-1 font-bold">{title}</h5>
            </SheetTitle>
            <span className="music-artistName text-xs">{artist}</span>
            {genre && <div className="music-genre text-xs text-muted-foreground">{genre}</div>}
            <hr className="mb-0" />
          </div>
        </div>
        <div className="song-detail-content mx-4">{children}</div>
      </div>
    </SheetContent>
  );
}

interface SongScoreCardProps {
  label: ReactNode;
  marker?: string;
  headerClassName?: string;
  playCount?: number;
  playCountLabel?: string;
  onSelect?: () => void;
  children: ReactNode;
}

export function SongScoreCard({
  label, marker, headerClassName, playCount, playCountLabel = 'Playcount', onSelect, children,
}: SongScoreCardProps) {
  return (
    <div className={cn('panel my-2', onSelect && 'interactive-panel')}>
      <div className={cn('panel-header py-1 px-2', headerClassName)}>
        <div className="inline-row min-w-0">
          {marker !== undefined && <Square size="1em" fill="currentColor" className={cn('shrink-0', marker)} />}
          {onSelect ? (
            <button
              type="button"
              className="song-score-card-trigger ps-1 fine-print min-w-0 truncate text-start after:absolute after:inset-0 after:z-10"
              onClick={onSelect}
            >
              {label}
            </button>
          ) : (
            <span className="ps-1 fine-print min-w-0 truncate">{label}</span>
          )}
        </div>
      </div>
      <div className="panel-body py-1 px-4">
        <div className="difficulty-detail-body flex items-center justify-between">{children}</div>
      </div>
      {playCount != null && (
        <div className="panel-footer truncate py-1">
          <div className="fine-print">
            <span className="text-muted-foreground fine-print">{playCountLabel}</span> {playCount}
          </div>
        </div>
      )}
    </div>
  );
}
