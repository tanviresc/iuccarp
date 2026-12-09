import { useState } from 'react';
import { AREA_IMAGE_CANDIDATES, type PortalAreaKey } from '@/features/home/homeImages';
import { cn } from '@/lib/utils';

export function AreaCoverImage({
  area,
  alt,
  className,
}: {
  area: PortalAreaKey;
  alt: string;
  className?: string;
}) {
  const candidates = AREA_IMAGE_CANDIDATES[area];
  const [index, setIndex] = useState(0);
  const src = candidates[index] ?? candidates[candidates.length - 1];

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => {
        if (index < candidates.length - 1) {
          setIndex((i) => i + 1);
        }
      }}
      className={cn('h-full w-full object-cover', className)}
    />
  );
}
