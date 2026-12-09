/**
 * Place your 4 Core Platform Area cover images inside:
 *   e:\IUCCARP\apps\web\public\images\
 *
 * Supported filenames (AreaCoverImage checks .jpg -> .png -> .webp -> SVG fallback):
 *   - area-capstone.jpg (or .png / .webp)
 *   - area-career.jpg   (or .png / .webp)
 *   - area-alumni.jpg   (or .png / .webp)
 *   - area-research.jpg (or .png / .webp)
 */
export type PortalAreaKey = 'capstone' | 'career' | 'alumni' | 'research';

export const AREA_IMAGE_CANDIDATES: Record<PortalAreaKey, string[]> = {
  capstone: [
    '/images/area-capstone.jpg',
    '/images/area-capstone.png',
    '/images/area-capstone.webp',
    '/images/capstone-preview.svg',
  ],
  career: [
    '/images/area-career.jpg',
    '/images/area-career.png',
    '/images/area-career.webp',
    '/images/career-preview.svg',
  ],
  alumni: [
    '/images/area-alumni.jpg',
    '/images/area-alumni.png',
    '/images/area-alumni.webp',
    '/images/alumni-preview.svg',
  ],
  research: [
    '/images/area-research.jpg',
    '/images/area-research.png',
    '/images/area-research.webp',
    '/images/research-preview.svg',
  ],
};

export const HOME_IMAGES = {
  hero: '/images/hero-banner.svg',
  capstone: '/images/capstone-preview.svg',
  career: '/images/career-preview.svg',
  alumni: '/images/alumni-preview.svg',
  research: '/images/research-preview.svg',
} as const;
