import React, { useEffect, useState } from 'react';
import { resolveMediaUrl } from '../lib/api';
import { autoFixAltText } from '../utils/seoEngine';

interface SmartImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
  loading?: 'eager' | 'lazy';
  decoding?: 'async' | 'sync' | 'auto';
  fetchPriority?: 'high' | 'low' | 'auto';
}

export const SmartImage: React.FC<SmartImageProps> = ({
  src,
  alt,
  className = '',
  fallbackTitle,
  loading = 'lazy',
  decoding = 'async',
  fetchPriority,
}) => {
  const [failed, setFailed] = useState(false);
  const resolvedSrc = resolveMediaUrl(src);
  const seoAlt = autoFixAltText(alt, fallbackTitle);

  useEffect(() => {
    setFailed(false);
  }, [resolvedSrc]);

  if (!resolvedSrc || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#F3ECE1] via-[#FAF7F2] to-[#E6DCCE] text-[#6B584C] p-6 text-center ${className}`}
        role="img"
        aria-label={seoAlt}
      >
        <svg
          className="w-8 h-8 mb-2 text-[#B89352]"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.2"
        >
          <path d="M12 2L14.5 9.5L22 12L14.5 14.5L12 22L9.5 14.5L2 12L9.5 9.5L12 2Z" />
        </svg>
        <span className="font-serif text-base text-[#2C1E18]">
          {fallbackTitle || seoAlt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={resolvedSrc}
      alt={seoAlt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
      loading={loading}
      decoding={decoding}
      fetchPriority={fetchPriority}
    />
  );
};
