import { describe, expect, it } from 'vitest';
import { LAYOUTS } from '../src/layouts';
import {
  applySlotClip,
  drawTemplateBackground,
  drawTemplateOverlay,
  getTemplate,
  TEMPLATES,
} from '../src/templates';

interface MockCall {
  op: string;
  args: unknown[];
}

function createRecordingContext(): { ctx: CanvasRenderingContext2D; calls: MockCall[] } {
  const calls: MockCall[] = [];
  const record =
    (op: string) =>
    (...args: unknown[]) => {
      calls.push({ op, args });
    };

  const mock = {
    fillStyle: '#000000',
    strokeStyle: '#000000',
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
    save: record('save'),
    restore: record('restore'),
    beginPath: record('beginPath'),
    closePath: record('closePath'),
    moveTo: record('moveTo'),
    lineTo: record('lineTo'),
    quadraticCurveTo: record('quadraticCurveTo'),
    bezierCurveTo: record('bezierCurveTo'),
    arc: record('arc'),
    ellipse: record('ellipse'),
    rect: record('rect'),
    roundRect: record('roundRect'),
    clip: record('clip'),
    fill: record('fill'),
    stroke: record('stroke'),
    fillRect: record('fillRect'),
    strokeRect: record('strokeRect'),
    fillText: record('fillText'),
    setLineDash: record('setLineDash'),
    translate: record('translate'),
    rotate: record('rotate'),
    scale: record('scale'),
    createLinearGradient: () => ({ addColorStop: record('addColorStop') }),
    createRadialGradient: () => ({ addColorStop: record('addColorStop') }),
    measureText: (text: string) => ({ width: text.length * 24 }),
  };

  return { ctx: mock as unknown as CanvasRenderingContext2D, calls };
}

describe('16 procedural Canvas 2D frame templates', () => {
  it('registers all 16 distinct frame templates in catalog order', () => {
    expect(TEMPLATES.map((t) => t.id)).toEqual([
      'box-polka',
      'receipt-thermal',
      'y2k-aura',
      'film-35mm',
      'vhs-camcorder',
      'retro-os',
      'comic-pop',
      'magazine-cover',
      'coquette-lace',
      'scrapbook-tape',
      'gingham-matcha',
      'arcade-neon',
      'denim-rivets',
      'diner-checker',
      'vinyl-sleeve',
      'tarot-night',
    ]);
  });

  it('paints background, slot clip, and overlay with balanced canvas save/restore across every template and layout', () => {
    for (const template of TEMPLATES) {
      for (const layout of LAYOUTS) {
        const { ctx, calls } = createRecordingContext();
        drawTemplateBackground(ctx, layout, template);
        const bgSaves = calls.filter((c) => c.op === 'save').length;
        const bgRestores = calls.filter((c) => c.op === 'restore').length;
        expect(bgRestores, `${template.id} ${layout.id} background save/restore`).toBe(bgSaves);

        for (const slot of layout.slots) {
          applySlotClip(ctx, slot, template);
        }
        drawTemplateOverlay(ctx, layout, template, 'Bilik Foto', '01.12.26');
        const totalSaves = calls.filter((c) => c.op === 'save').length;
        const totalRestores = calls.filter((c) => c.op === 'restore').length;
        expect(totalRestores, `${template.id} ${layout.id} overlay save/restore`).toBe(totalSaves);

        expect(calls.some((c) => c.op === 'fillRect')).toBe(true);
        const textDraws = calls.filter((c) => c.op === 'fillText');
        expect(textDraws.length).toBeGreaterThanOrEqual(layout.titleBands.length);
      }
    }
  });

  it('draws a dashed center cut guide at x=600 for same-background double strips', () => {
    const doubleLayout = LAYOUTS[0]!;
    const { ctx, calls } = createRecordingContext();
    drawTemplateBackground(ctx, doubleLayout, getTemplate('receipt-thermal'));
    drawTemplateOverlay(ctx, doubleLayout, getTemplate('receipt-thermal'), 'Bilik Foto', null);

    const cutMove = calls.find((c) => c.op === 'moveTo' && c.args[0] === 600);
    expect(cutMove).toBeDefined();
  });

  it('clips arched cameo photo windows on coquette-lace and tarot-night', () => {
    const singleLayout = LAYOUTS[2]!;
    for (const id of ['coquette-lace', 'tarot-night'] as const) {
      const { ctx, calls } = createRecordingContext();
      applySlotClip(ctx, singleLayout.slots[0]!, getTemplate(id));
      expect(calls.some((c) => c.op === 'clip')).toBe(true);
      expect(calls.some((c) => c.op === 'roundRect')).toBe(true);
    }
  });
});
