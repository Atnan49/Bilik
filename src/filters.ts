import type { FilterId, FilterSpec } from './types';

export const FILTERS: readonly FilterSpec[] = [
  {
    id: 'original',
    name: 'Original',
    shortName: 'Original',
    description: 'Warna asli foto tanpa ubahan.',
  },
  {
    id: 'flash',
    name: 'Flash Photobox',
    shortName: 'Flash',
    description: 'Wajah cerah dengan kontras tegas dan vignette tipis khas flash.',
  },
  {
    id: 'warm',
    name: 'Film Hangat',
    shortName: 'Hangat',
    description: 'Nuansa amber lembut ala film analog.',
  },
  {
    id: 'bw',
    name: 'Hitam Putih',
    shortName: 'B & W',
    description: 'Monokrom kontras klasik photobooth.',
  },
];

function clampByte(v: number): number {
  if (v < 0) return 0;
  if (v > 255) return 255;
  return Math.round(v);
}

// Pixel math replaces ctx.filter so iOS Safari matches Chrome and Firefox exactly.
export function applyPixelFilter(data: Uint8ClampedArray, filter: FilterId): void {
  if (filter === 'original') return;

  for (let i = 0; i < data.length; i += 4) {
    const r0 = data[i]!;
    const g0 = data[i + 1]!;
    const b0 = data[i + 2]!;

    if (filter === 'flash') {
      const rLift = r0 * 1.08 + 5;
      const gLift = g0 * 1.08 + 5;
      const bLift = b0 * 1.08 + 5;

      const rCon = (rLift - 128) * 1.14 + 128;
      const gCon = (gLift - 128) * 1.14 + 128;
      const bCon = (bLift - 128) * 1.14 + 128;

      const lum = 0.299 * rCon + 0.587 * gCon + 0.114 * bCon;
      data[i] = clampByte(lum + (rCon - lum) * 1.06);
      data[i + 1] = clampByte(lum + (gCon - lum) * 1.06);
      data[i + 2] = clampByte(lum + (bCon - lum) * 1.06);
      continue;
    }

    if (filter === 'warm') {
      const rW = (r0 - 128) * 1.05 + 128 + 14;
      const gW = (g0 - 128) * 1.05 + 128 + 7;
      const bW = (b0 - 128) * 1.05 + 128 - 8;
      data[i] = clampByte(rW * 0.96 + 10);
      data[i + 1] = clampByte(gW * 0.96 + 10);
      data[i + 2] = clampByte(bW * 0.96 + 8);
      continue;
    }

    const gray = 0.299 * r0 + 0.587 * g0 + 0.114 * b0;
    const bw = clampByte((gray - 128) * 1.22 + 132);
    data[i] = bw;
    data[i + 1] = bw;
    data[i + 2] = bw;
  }
}

export function getFilterVignetteAlpha(filter: FilterId): number {
  switch (filter) {
    case 'flash':
      return 0.26;
    case 'warm':
      return 0.22;
    case 'bw':
      return 0.28;
    default:
      return 0;
  }
}
