import { describe, expect, it } from 'vitest';
import { applyPixelFilter, FILTERS, getFilterVignetteAlpha } from '../src/filters';

describe('pixel-level photo filters', () => {
  it('defines all 4 curated filters', () => {
    expect(FILTERS.map((f) => f.id)).toEqual(['original', 'flash', 'warm', 'bw']);
  });

  it('keeps original pixels identical', () => {
    const data = new Uint8ClampedArray([120, 140, 160, 255, 10, 20, 30, 200]);
    applyPixelFilter(data, 'original');
    expect(Array.from(data)).toEqual([120, 140, 160, 255, 10, 20, 30, 200]);
    expect(getFilterVignetteAlpha('original')).toBe(0);
  });

  it('brightens midtones for flash filter while clamping channels and preserving alpha', () => {
    const data = new Uint8ClampedArray([128, 128, 128, 255, 250, 250, 250, 180]);
    applyPixelFilter(data, 'flash');
    expect(data[0]).toBeGreaterThan(128);
    expect(data[1]).toBeGreaterThan(128);
    expect(data[2]).toBeGreaterThan(128);
    expect(data[3]).toBe(255);
    expect(data[4]).toBeLessThanOrEqual(255);
    expect(data[7]).toBe(180);
    expect(getFilterVignetteAlpha('flash')).toBeGreaterThan(0);
  });

  it('shifts warm film toward amber (R > B) and lifts pure black', () => {
    const data = new Uint8ClampedArray([120, 120, 120, 255, 0, 0, 0, 255]);
    applyPixelFilter(data, 'warm');
    expect(data[0]!).toBeGreaterThan(data[2]!);
    expect(data[4]!).toBeGreaterThan(0);
    expect(data[3]).toBe(255);
  });

  it('converts color pixels to balanced grayscale for bw filter', () => {
    const data = new Uint8ClampedArray([220, 60, 40, 255, 40, 200, 120, 255]);
    applyPixelFilter(data, 'bw');
    expect(data[0]).toBe(data[1]);
    expect(data[1]).toBe(data[2]);
    expect(data[3]).toBe(255);
    expect(data[4]).toBe(data[5]);
    expect(data[5]).toBe(data[6]);
  });
});
