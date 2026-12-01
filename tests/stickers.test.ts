import { describe, expect, it } from 'vitest';
import { getLayout } from '../src/layouts';
import {
  clampStickerCoord,
  drawStickers,
  expandStickersForRender,
  hitTestSticker,
  STICKER_CATALOG,
  STICKER_COLORS,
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
    moveTo: noop('moveTo'),
    lineTo: noop('lineTo'),
    bezierCurveTo: noop('bezierCurveTo'),
    quadraticCurveTo: noop('quadraticCurveTo'),
    arc: noop('arc'),
    ellipse: noop('ellipse'),
    rect: noop('rect'),
    roundRect: noop('roundRect'),
    fill: noop('fill'),
    stroke: noop('stroke'),
    fillText: noop('fillText'),
    setLineDash: noop('setLineDash'),
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, ops };
}

describe('cute vector sticker catalog and geometry', () => {
  it('provides all 12 built-in cute vector stickers and 6 palette colors', () => {
    expect(STICKER_CATALOG.map((s) => s.kind)).toEqual([
      'bow',
      'heart',
      'flower',
      'cherry',
      'butterfly',
      'crown',
      'sparkle',
      'star',
      'cloud',
      'glasses',
      'stamp-xoxo',
      'stamp-bestie',
    ]);
    expect(STICKER_COLORS).toHaveLength(6);
  });

  it('clamps normalized sticker coordinates safely inside [0.04, 0.96]', () => {
    expect(clampStickerCoord(-0.25)).toBe(0.04);
    expect(clampStickerCoord(1.4)).toBe(0.96);
    expect(clampStickerCoord(0.5)).toBe(0.5);
  });

  it('mirrors stickers across both halves only on double-4-twin when mirrorTwin is enabled', () => {
    const sticker: StickerItem = {
      id: 'st-1',
      kind: 'bow',
      nx: 0.22,
      ny: 0.3,
      scale: 1,
      rotation: 12,
      color: '#F28BA8',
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
      kind: 'heart',
      nx: 0.5,
      ny: 0.5,
      scale: 1,
      rotation: 0,
      color: '#D93848',
    };
    const top: StickerItem = {
      id: 'top',
      kind: 'bow',
      nx: 0.51,
      ny: 0.5,
      scale: 1,
      rotation: 0,
      color: '#F28BA8',
    };

    expect(hitTestSticker([bottom, top], layout, 0.5, 0.5)).toBe('top');
    expect(hitTestSticker([bottom, top], layout, 0.1, 0.1)).toBeNull();
  });

  it('hits mirrored twin sticker copies on double-4-twin when mirrorTwin is true', () => {
    const twinLayout = getLayout('double-4-twin');
    const sticker: StickerItem = {
      id: 'twin-bow',
      kind: 'bow',
      nx: 0.22,
      ny: 0.3,
      scale: 1,
      rotation: 0,
      color: '#F28BA8',
    };

    expect(hitTestSticker([sticker], twinLayout, 0.72, 0.3, true)).toBe('twin-bow');
    expect(hitTestSticker([sticker], twinLayout, 0.72, 0.3, false)).toBeNull();
  });

  it('paints all 12 vector stickers and custom emoji, omitting selection dash ring on export', () => {
    const layout = getLayout('double-8');
    const items: StickerItem[] = [
      ...STICKER_CATALOG.map((entry, idx) => ({
        id: `s-${idx}`,
        kind: entry.kind,
        nx: 0.25,
        ny: 0.25,
        scale: 1,
        rotation: 0,
        color: '#F28BA8',
      })),
      {
        id: 'emoji-1',
        kind: 'custom-text',
        nx: 0.5,
        ny: 0.5,
        scale: 1.1,
        rotation: -8,
        color: '#231A16',
        customText: 'XOXO',
      },
    ];

    const preview = createStickerMockCtx();
    drawStickers(preview.ctx, items, layout, {
      mirrorTwin: false,
      selectedId: 's-0',
      includeSelection: true,
    });
    expect(preview.ops).toContain('setLineDash');

    const exported = createStickerMockCtx();
    drawStickers(exported.ctx, items, layout, {
      mirrorTwin: false,
      selectedId: 's-0',
      includeSelection: false,
    });
    expect(exported.ops).not.toContain('setLineDash');
  });
});
