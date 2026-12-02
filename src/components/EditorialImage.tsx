import { useState } from 'react';
import { Layers } from 'lucide-react';
import { assetUrl } from '../utils/assetUrl';

interface EditorialImageProps {
  src: string;
  alt: string;
  fallbackTitle: string;
  className?: string;
}

export function EditorialImage({ src, alt, fallbackTitle, className = '' }: EditorialImageProps) {
  const [failed, setFailed] = useState(false);
  const resolvedSrc = /^(?:https?:|data:|blob:)/.test(src) ? src : assetUrl(src);

  if (failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#0C2127] via-[#133A42] to-[#0F766E] p-6 text-center text-teal-50 ${className}`}
      >
        <Layers className="h-7 w-7 text-teal-300/80" aria-hidden="true" />
        <span className="mt-2 font-display text-sm font-semibold tracking-tight">
          {fallbackTitle}
        </span>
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
