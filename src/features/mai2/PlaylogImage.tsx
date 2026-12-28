import { useState, type ReactNode } from 'react';
import { enableImages } from '@/lib/utils';

type Props = {
  src: string;
  alt?: string;
  className?: string;
  fallback?: ReactNode;
};

// Keep the label in the layout until the same image element has loaded.
// Keying by URL also resets failed/loaded state when a visibility toggle changes.
export function PlaylogImage(props: Props) {
  return <ImageWithFallback key={props.src} {...props} />;
}

function ImageWithFallback({ src, alt, className, fallback }: Props) {
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  const label = fallback ?? (alt ? <span className={className}>{alt}</span> : null);
  if (!enableImages || !src || status === 'failed') return label;
  return (
    <>
      {status !== 'ready' && label}
      <img
        src={src}
        alt={alt ?? ''}
        className={className}
        hidden={status !== 'ready'}
        referrerPolicy="strict-origin-when-cross-origin"
        onLoad={() => setStatus('ready')}
        onError={() => setStatus('failed')}
      />
    </>
  );
}
