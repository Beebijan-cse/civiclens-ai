import { useEffect, useState } from 'react';
import { ImageOff } from 'lucide-react';
import { resolveMediaUrl } from '../lib/api';

function isSafeImageSrc(src) {
  if (!src || typeof src !== 'string') return false;
  const trimmed = src.trim();
  return (
    trimmed.startsWith('/') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://localhost:') ||
    trimmed.startsWith('http://127.0.0.1:') ||
    trimmed.startsWith('data:image/jpeg;base64,') ||
    trimmed.startsWith('data:image/png;base64,') ||
    trimmed.startsWith('data:image/webp;base64,')
  );
}

export function SafeImage({
  src,
  alt,
  className = '',
  fallbackTitle = 'Civic photograph unavailable',
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const resolvedSrc = resolveMediaUrl(src);

  if (!isSafeImageSrc(resolvedSrc) || failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center gap-2 bg-[#F1F5F9] text-[#475569] border border-[#E2E8F0] p-6 text-center ${className}`}
      >
        <ImageOff className="w-6 h-6 text-[#64748B]" aria-hidden="true" />
        <span className="text-xs font-medium text-[#334155]">{fallbackTitle}</span>
      </div>
    );
  }

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
