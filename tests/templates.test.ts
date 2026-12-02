import { describe, expect, it } from 'vitest';
import { LAYOUTS } from '../src/layouts';
import {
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
    arc: record('arc'),
    ellipse: record('ellipse'),
    rect: record('rect'),
    roundRect: record('roundRect'),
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
    measureText: (text: string) => ({ width: text.length * 24 }),
  };

  return { ctx: mock as unknown as CanvasRenderingContext2D, calls };
}

describe('16 procedural Canvas 2D frame templates', () => {
  it('registers all 16 distinct frame templates in catalog order', () => {
    expect(TEMPLATES.map((t) => t.id)).toEqual([
      'box-polka',
      'marun-polka',
      'matcha-polka',
      'film-35mm',
      'checker-retro',
      'garis-studio',
      'kartu-pos',
      'zine-editorial',
      'minimal-galeri',
      'coquette-lace',
      'denim-stitch',
      'y2k-chrome',
      'sakura-petal',
      'kertas-koran',
      'polaroid-krem',
      'midnight-star',
    ]);
  });

  it('paints background and overlay cleanly across every template and layout combination', () => {
    for (const template of TEMPLATES) {
      for (const layout of LAYOUTS) {
        const { ctx, calls } = createRecordingContext();
        drawTemplateBackground(ctx, layout, template);
        drawTemplateOverlay(ctx, layout, template, 'Bilik Foto', '01.12.26');

        expect(calls.some((c) => c.op === 'fillRect')).toBe(true);
        const textDraws = calls.filter((c) => c.op === 'fillText');
        expect(textDraws.length).toBeGreaterThanOrEqual(layout.titleBands.length);
      }
    }
  });

  it('draws a dashed center cut guide at x=600 for same-background double strips', () => {
    const doubleLayout = LAYOUTS[0]!;
    const { ctx, calls } = createRecordingContext();
    drawTemplateBackground(ctx, doubleLayout, getTemplate('minimal-galeri'));
    drawTemplateOverlay(ctx, doubleLayout, getTemplate('minimal-galeri'), 'Bilik Foto', null);

    const cutMove = calls.find((c) => c.op === 'moveTo' && c.args[0] === 600);
    expect(cutMove).toBeDefined();
  });

  it('omits flanking title dots when custom title is empty', () => {
    const doubleLayout = LAYOUTS[0]!;
    const { ctx, calls } = createRecordingContext();
    drawTemplateOverlay(ctx, doubleLayout, getTemplate('box-polka'), '   ', null);

    const arcs = calls.filter((c) => c.op === 'arc');
    expect(arcs).toHaveLength(0);
  });
});
