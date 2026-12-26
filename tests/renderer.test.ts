import { afterEach, describe, expect, it, vi } from 'vitest';
import { getLayout } from '../src/layouts';
import {
  createDemoSampleStrip,
  renderBaseStripToCanvas,
  renderScaledStripToCanvas,
  renderSingleStripSlice,
  renderStripToCanvas,
} from '../src/renderer';
import type { PhotoSlot } from '../src/types';

function createMock2dContext() {
  const calls: Array<{ op: string; args: unknown[] }> = [];
  const rec =
    (op: string) =>
    (...args: unknown[]) => {
      calls.push({ op, args });
    };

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
    font: '16px sans-serif',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    globalAlpha: 1,
    save: rec('save'),
    restore: rec('restore'),
    setTransform: rec('setTransform'),
    clearRect: rec('clearRect'),
    scale: rec('scale'),
    translate: rec('translate'),
    rotate: rec('rotate'),
    beginPath: rec('beginPath'),
    closePath: rec('closePath'),
    moveTo: rec('moveTo'),
    lineTo: rec('lineTo'),
    quadraticCurveTo: rec('quadraticCurveTo'),
    bezierCurveTo: rec('bezierCurveTo'),
    arc: rec('arc'),
    ellipse: rec('ellipse'),
    rect: rec('rect'),
    roundRect: rec('roundRect'),
    clip: rec('clip'),
    fill: rec('fill'),
    stroke: rec('stroke'),
    fillRect: rec('fillRect'),
    strokeRect: rec('strokeRect'),
    fillText: rec('fillText'),
    strokeText: rec('strokeText'),
    setLineDash: rec('setLineDash'),
    drawImage: rec('drawImage'),
    getImageData: vi.fn((_x: number, _y: number, w: number, h: number) => ({
      data: new Uint8ClampedArray(w * h * 4).fill(120),
      width: w,
      height: h,
    })),
    putImageData: rec('putImageData'),
    createLinearGradient: () => ({ addColorStop: rec('addColorStop') }),
    createRadialGradient: () => ({ addColorStop: rec('addColorStop') }),
    measureText: (text: string) => ({ width: text.length * 16 }),
  };

  return { ctx: ctx as unknown as CanvasRenderingContext2D, calls };
}

function makeSlot(id: string, width = 1080, height = 1920, cropX = 0, cropY = 0): PhotoSlot {
  return {
    id,
    cropX,
    cropY,
    image: {
      source: document.createElement('canvas'),
      width,
      height,
      previewUrl: `blob:${id}`,
      close: vi.fn(),
    },
  };
}

describe('Canvas strip renderer, crop pan, caching, and slicing', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('reuses filteredSlotCache for identical slot/filter/crop and invalidates when crop changes', () => {
    const contexts = new Map<HTMLCanvasElement, ReturnType<typeof createMock2dContext>>();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (
      this: HTMLCanvasElement,
    ) {
      let entry = contexts.get(this);
      if (!entry) {
        entry = createMock2dContext();
        contexts.set(this, entry);
      }
      return entry.ctx;
    });

    const cache = new Map<string, HTMLCanvasElement>();
    const target = document.createElement('canvas');
    const slot0 = makeSlot('p1', 1080, 1920, 0, 0);

    renderBaseStripToCanvas(target, {
      layoutId: 'single-3',
      templateId: 'receipt-thermal',
      filterId: 'flash',
      slots: [slot0, null, null],
      title: 'Bilik',
      dateText: '26.12.26',
      filteredSlotCache: cache,
    });
    expect(cache.size).toBe(1);
    const firstKey = Array.from(cache.keys())[0]!;
    expect(firstKey).toContain('0.00,0.00');

    // Second render with identical crop hits cache instead of adding another entry.
    renderBaseStripToCanvas(target, {
      layoutId: 'single-3',
      templateId: 'film-35mm',
      filterId: 'flash',
      slots: [slot0, null, null],
      title: 'Bilik',
      dateText: '26.12.26',
      filteredSlotCache: cache,
    });
    expect(cache.size).toBe(1);

    // Changing cropY creates a distinct cache key so the panned frame re-renders immediately.
    const pannedSlot = makeSlot('p1', 1080, 1920, 0, -0.5);
    renderBaseStripToCanvas(target, {
      layoutId: 'single-3',
      templateId: 'film-35mm',
      filterId: 'flash',
      slots: [pannedSlot, null, null],
      title: 'Bilik',
      dateText: '26.12.26',
      filteredSlotCache: cache,
    });
    expect(cache.size).toBe(2);
    expect(Array.from(cache.keys())[1]).toContain('0.00,-0.50');
  });

  it('renders scaled demo thumbnails directly at target scale without allocating full 1200x1800 canvas', () => {
    const createdDimensions: Array<[number, number]> = [];
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (
      this: HTMLCanvasElement,
    ) {
      createdDimensions.push([this.width, this.height]);
      return createMock2dContext().ctx;
    });

    const demo = createDemoSampleStrip('double-8', 'love-letter', 0.2);
    expect(demo.width).toBe(240);
    expect(demo.height).toBe(360);
    expect(createdDimensions.some(([w, h]) => w === 1200 && h === 1800)).toBe(false);
  });

  it('resets transform when compositing preRenderedBase and slices 600x1800 single strip from 4R double strip', () => {
    const contexts = new Map<HTMLCanvasElement, ReturnType<typeof createMock2dContext>>();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (
      this: HTMLCanvasElement,
    ) {
      let entry = contexts.get(this);
      if (!entry) {
        entry = createMock2dContext();
        contexts.set(this, entry);
      }
      return entry.ctx;
    });

    const base = document.createElement('canvas');
    base.width = 1200;
    base.height = 1800;
    const target = document.createElement('canvas');

    renderStripToCanvas(
      target,
      {
        layoutId: 'double-8',
        templateId: 'love-letter',
        filterId: 'original',
        slots: Array.from({ length: 8 }, () => null),
        title: 'Bilik',
        dateText: null,
      },
      base,
    );

    const targetCalls = contexts.get(target)?.calls ?? [];
    expect(targetCalls.some((c) => c.op === 'setTransform')).toBe(true);
    expect(targetCalls.some((c) => c.op === 'drawImage' && c.args[0] === base)).toBe(true);

    const scaled = document.createElement('canvas');
    renderScaledStripToCanvas(
      scaled,
      {
        layoutId: 'double-8',
        templateId: 'receipt-thermal',
        filterId: 'original',
        slots: Array.from({ length: 8 }, () => null),
        title: 'Bilik',
        dateText: null,
        showCutGuide: false,
      },
      0.42,
    );
    expect(scaled.width).toBe(504);
    expect(scaled.height).toBe(756);

    const slice = renderSingleStripSlice(target, getLayout('double-8'));
    expect(slice.width).toBe(600);
    expect(slice.height).toBe(1800);
  });
});
