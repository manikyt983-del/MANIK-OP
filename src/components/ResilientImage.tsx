import { useState } from 'react';
import { Crosshair } from 'lucide-react';

interface ResilientImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

export function ResilientImage({ src, alt, className = '', fallbackLabel }: ResilientImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`relative overflow-hidden bg-gradient-to-br from-[#1C1F25] via-[#14161A] to-[#0B0C0E] flex flex-col items-center justify-center gap-2 text-[#9AA1AC] ${className}`}
      >
        <div
          className="absolute inset-0 opacity-30"
          style={{
            backgroundImage:
              'radial-gradient(circle at 75% 25%, rgba(249,115,22,0.22), transparent 55%)',
          }}
        />
        <Crosshair className="w-7 h-7 text-[#F97316]/70 relative z-10" />
        {fallbackLabel && (
          <span className="text-xs font-medium tracking-wide text-[#9AA1AC] relative z-10">
            {fallbackLabel}
          </span>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
