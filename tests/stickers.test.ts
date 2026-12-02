import { describe, expect, it } from 'vitest';
import { getLayout } from '../src/layouts';
import {
  clampStickerCoord,
  drawStickers,
  EMOJI_STICKERS,
  expandStickersForRender,
  getEmojiStickersByCategory,
  hitTestSticker,
  STICKER_CATEGORIES,
} from '../src/stickers';
import type { StickerItem } from '../src/types';

function createStickerMockCtx() {
  const ops: string[] = [];
  const noop = (name: string) => () => ops.push(name);
  const ctx = {
    fillStyle: '#000',
    strokeStyle: '#000',
    lineWidth: 1,
    lineJoin: 'round',
    lineCap: 'round',
    shadowColor: 'transparent',
    shadowBlur: 0,
    shadowOffsetX: 0,
    shadowOffsetY: 0,
    font: '24px sans-serif',
    textAlign: 'center',
    textBaseline: 'middle',
    save: noop('save'),
    restore: noop('restore'),
    translate: noop('translate'),
    rotate: noop('rotate'),
    scale: noop('scale'),
    beginPath: noop('beginPath'),
    closePath: noop('closePath'),
    rect: noop('rect'),
    roundRect: noop('roundRect'),
    fill: noop('fill'),
    stroke: noop('stroke'),
    fillText: noop('fillText'),
    strokeText: noop('strokeText'),
    setLineDash: noop('setLineDash'),
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, ops };
}

describe('emoji sticker catalog and geometry', () => {
  it('provides 5 categories with 12 unique photobooth emojis each (60 total)', () => {
    expect(STICKER_CATEGORIES.map((c) => c.id)).toEqual([
      'populer',
      'lucu',
      'gaya',
      'cinta',
      'pesta',
    ]);
    expect(EMOJI_STICKERS).toHaveLength(60);

    const uniqueEmojis = new Set(EMOJI_STICKERS.map((s) => s.emoji));
    expect(uniqueEmojis.size).toBe(60);

    for (const cat of STICKER_CATEGORIES) {
      expect(getEmojiStickersByCategory(cat.id)).toHaveLength(12);
    }
  });

  it('clamps normalized sticker coordinates safely inside [0.04, 0.96]', () => {
    expect(clampStickerCoord(-0.25)).toBe(0.04);
    expect(clampStickerCoord(1.4)).toBe(0.96);
    expect(clampStickerCoord(0.5)).toBe(0.5);
  });

  it('mirrors stickers across both halves only on double-4-twin when mirrorTwin is enabled', () => {
    const sticker: StickerItem = {
      id: 'st-1',
      text: '🎀',
      nx: 0.22,
      ny: 0.3,
      scale: 1,
      rotation: 12,
    };

    const twinLayout = getLayout('double-4-twin');
    const mirrored = expandStickersForRender([sticker], twinLayout, true);
    expect(mirrored).toHaveLength(2);
    expect(mirrored[0]!.nx).toBeCloseTo(0.22, 4);
    expect(mirrored[1]!.nx).toBeCloseTo(0.72, 4);
    expect(mirrored[1]!.isMirrorCopy).toBe(true);

    const rightSticker: StickerItem = { ...sticker, nx: 0.78 };
    const mirroredLeft = expandStickersForRender([rightSticker], twinLayout, true);
    expect(mirroredLeft[1]!.nx).toBeCloseTo(0.28, 4);

    expect(expandStickersForRender([sticker], twinLayout, false)).toHaveLength(1);
    expect(expandStickersForRender([sticker], getLayout('double-8'), true)).toHaveLength(1);
    expect(expandStickersForRender([sticker], getLayout('single-4'), true)).toHaveLength(1);
  });

  it('selects the top-most overlapping sticker in hitTestSticker and null on empty space', () => {
    const layout = getLayout('double-8');
    const bottom: StickerItem = {
      id: 'bottom',
      text: '💖',
      nx: 0.5,
      ny: 0.5,
      scale: 1,
      rotation: 0,
    };
    const top: StickerItem = {
      id: 'top',
      text: '🎀',
      nx: 0.51,
      ny: 0.5,
      scale: 1,
      rotation: 0,
    };

    expect(hitTestSticker([bottom, top], layout, 0.5, 0.5)).toBe('top');
    expect(hitTestSticker([bottom, top], layout, 0.1, 0.1)).toBeNull();
  });

  it('hits mirrored twin sticker copies on double-4-twin when mirrorTwin is true', () => {
    const twinLayout = getLayout('double-4-twin');
    const sticker: StickerItem = {
      id: 'twin-bow',
      text: '🎀',
      nx: 0.22,
      ny: 0.3,
      scale: 1,
      rotation: 0,
    };

    expect(hitTestSticker([sticker], twinLayout, 0.72, 0.3, true)).toBe('twin-bow');
    expect(hitTestSticker([sticker], twinLayout, 0.72, 0.3, false)).toBeNull();
  });

  it('paints emoji and custom short text stickers, omitting selection dash ring on export', () => {
    const layout = getLayout('double-8');
    const items: StickerItem[] = [
      { id: 's-emoji', text: '🎀', nx: 0.25, ny: 0.25, scale: 1, rotation: -8 },
      { id: 's-multi', text: '✨💖', nx: 0.5, ny: 0.35, scale: 1.2, rotation: 6 },
      { id: 's-word', text: 'BESTIE', nx: 0.75, ny: 0.45, scale: 1, rotation: 0 },
    ];

    const preview = createStickerMockCtx();
    drawStickers(preview.ctx, items, layout, {
      mirrorTwin: false,
      selectedId: 's-emoji',
      includeSelection: true,
    });
    expect(preview.ops.filter((op) => op === 'fillText')).toHaveLength(3);
    expect(preview.ops).toContain('strokeText');
    expect(preview.ops).toContain('setLineDash');

    const exported = createStickerMockCtx();
    drawStickers(exported.ctx, items, layout, {
      mirrorTwin: false,
      selectedId: 's-emoji',
      includeSelection: false,
    });
    expect(exported.ops.filter((op) => op === 'fillText')).toHaveLength(3);
    expect(exported.ops).not.toContain('setLineDash');
  });
});
