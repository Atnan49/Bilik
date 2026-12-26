import { describe, expect, it } from 'vitest';
import { computeCoverCrop, getCoverCropSlack, getLayout, LAYOUTS } from '../src/layouts';

describe('LAYOUTS specification', () => {
  it('defines all 6 photobooth layouts with exact 300 DPI dimensions and slot counts', () => {
    expect(LAYOUTS.map((l) => l.id)).toEqual([
      'double-8',
      'double-4-twin',
      'single-4',
      'single-3',
      'grid-2x2',
      'grid-2x3',
    ]);

    const double8 = getLayout('double-8');
    expect(double8.canvasWidth).toBe(1200);
    expect(double8.canvasHeight).toBe(1800);
    expect(double8.slotCount).toBe(8);
    expect(double8.slots).toHaveLength(8);
    expect(double8.duplicateHalf).toBe(false);

    const double4 = getLayout('double-4-twin');
    expect(double4.canvasWidth).toBe(1200);
    expect(double4.canvasHeight).toBe(1800);
    expect(double4.slotCount).toBe(4);
    expect(double4.slots).toHaveLength(8);
    expect(double4.duplicateHalf).toBe(true);
    expect(double4.slots.slice(4).map((s) => s.sourceIndex)).toEqual([0, 1, 2, 3]);

    const single4 = getLayout('single-4');
    expect(single4.canvasWidth).toBe(600);
    expect(single4.canvasHeight).toBe(1800);
    expect(single4.slotCount).toBe(4);

    const single3 = getLayout('single-3');
    expect(single3.canvasWidth).toBe(600);
    expect(single3.canvasHeight).toBe(1800);
    expect(single3.slotCount).toBe(3);

    const grid2x2 = getLayout('grid-2x2');
    expect(grid2x2.canvasWidth).toBe(1200);
    expect(grid2x2.canvasHeight).toBe(1800);
    expect(grid2x2.slotCount).toBe(4);

    const grid2x3 = getLayout('grid-2x3');
    expect(grid2x3.canvasWidth).toBe(1200);
    expect(grid2x3.canvasHeight).toBe(1800);
    expect(grid2x3.slotCount).toBe(6);
    expect(grid2x3.slots).toHaveLength(6);
  });

  it('keeps every photo slot strictly inside canvas bounds with zero overlap', () => {
    for (const layout of LAYOUTS) {
      for (let i = 0; i < layout.slots.length; i += 1) {
        const a = layout.slots[i]!;
        expect(a.x).toBeGreaterThanOrEqual(0);
        expect(a.y).toBeGreaterThanOrEqual(0);
        expect(a.x + a.width).toBeLessThanOrEqual(layout.canvasWidth);
        expect(a.y + a.height).toBeLessThanOrEqual(layout.canvasHeight);
        expect(a.sourceIndex).toBeGreaterThanOrEqual(0);
        expect(a.sourceIndex).toBeLessThan(layout.slotCount);

        for (let j = i + 1; j < layout.slots.length; j += 1) {
          const b = layout.slots[j]!;
          const overlaps =
            a.x < b.x + b.width &&
            a.x + a.width > b.x &&
            a.y < b.y + b.height &&
            a.y + a.height > b.y;
          expect(overlaps).toBe(false);
        }
      }
    }
  });
});

describe('computeCoverCrop', () => {
  it('crops wider landscape 16:9 images horizontally to fill a 4:3 slot', () => {
    const crop = computeCoverCrop(1920, 1080, 480, 360);
    expect(crop.sy).toBe(0);
    expect(crop.sh).toBe(1080);
    expect(crop.sw).toBeCloseTo(1440, 2);
    expect(crop.sx).toBeCloseTo(240, 2);
  });

  it('crops portrait 9:16 phone selfies vertically to fill a 4:3 slot without distortion', () => {
    const crop = computeCoverCrop(1080, 1920, 480, 360);
    expect(crop.sx).toBe(0);
    expect(crop.sw).toBe(1080);
    expect(crop.sh).toBeCloseTo(810, 2);
    expect(crop.sy).toBeCloseTo(555, 2);
  });

  it('crops ultra-wide 21:9 images cleanly into a 4:5 grid slot', () => {
    const crop = computeCoverCrop(2100, 900, 520, 650);
    expect(crop.sy).toBe(0);
    expect(crop.sh).toBe(900);
    expect(crop.sw).toBeCloseTo(720, 2);
    expect(crop.sx).toBeCloseTo(690, 2);
  });

  it('guards against non-positive dimensions without producing NaN', () => {
    const crop = computeCoverCrop(0, -100, 480, 360);
    expect(Number.isNaN(crop.sx)).toBe(false);
    expect(Number.isNaN(crop.sw)).toBe(false);
    expect(crop.sw).toBeGreaterThanOrEqual(0);
    expect(crop.sh).toBeGreaterThanOrEqual(0);
  });

  it('supports clamped horizontal and vertical crop pan offsets and reports available slack', () => {
    // 9:16 portrait in 4:3 slot has vertical slack only.
    expect(getCoverCropSlack(1080, 1920, 480, 360)).toEqual({ canPanX: false, canPanY: true });
    const topCrop = computeCoverCrop(1080, 1920, 480, 360, 0, -1);
    const bottomCrop = computeCoverCrop(1080, 1920, 480, 360, 0, 2.5);
    expect(topCrop.sy).toBeCloseTo(0, 2);
    expect(bottomCrop.sy + bottomCrop.sh).toBeCloseTo(1920, 2);

    // 16:9 landscape in 4:3 slot has horizontal slack only.
    expect(getCoverCropSlack(1920, 1080, 480, 360)).toEqual({ canPanX: true, canPanY: false });
    const leftCrop = computeCoverCrop(1920, 1080, 480, 360, -1, 0);
    const rightCrop = computeCoverCrop(1920, 1080, 480, 360, 1, 0);
    expect(leftCrop.sx).toBeCloseTo(0, 2);
    expect(rightCrop.sx + rightCrop.sw).toBeCloseTo(1920, 2);

    // Exact 4:3 match has no slack on either axis.
    expect(getCoverCropSlack(1200, 900, 480, 360)).toEqual({ canPanX: false, canPanY: false });
  });
});
