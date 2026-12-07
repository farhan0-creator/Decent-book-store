import React, { useState } from 'react';
import { BookOpen } from 'lucide-react';
import { isSafeAssetUrl } from '../utils/discovery';

interface ProtectedImageProps {
  src?: string | null;
  alt: string;
  className?: string;
  fallbackTitle?: string;
  eager?: boolean;
}

export const ProtectedImage: React.FC<ProtectedImageProps> = ({
  src,
  alt,
  className = '',
  fallbackTitle,
  eager = false,
}) => {
  const [failed, setFailed] = useState(false);
  const validSrc = src && isSafeAssetUrl(src) ? src : '';

  if (!validSrc || failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#EFECE5] via-[#E5E0D5] to-[#D8D1C2] text-[#4A463F] p-4 text-center select-none ${className}`}
      >
        <BookOpen className="w-7 h-7 text-[#1F4E46] opacity-60 mb-2" aria-hidden="true" />
        {fallbackTitle && (
          <span className="font-serif text-sm font-medium leading-snug line-clamp-3 text-[#1A1917]">
            {fallbackTitle}
          </span>
        )}
      </div>
    );
  }

  return (
    <img
      src={validSrc}
      alt={alt}
      loading={eager ? 'eager' : 'lazy'}
      decoding={eager ? 'sync' : 'async'}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};
