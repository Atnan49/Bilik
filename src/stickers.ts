import type { LayoutSpec, StickerItem, StickerKind } from './types';

export interface StickerDefinition {
  readonly kind: Exclude<StickerKind, 'custom-text'>;
  readonly label: string;
}

export interface StickerColorOption {
  readonly hex: string;
  readonly label: string;
}

export interface RenderStickerInstance {
  readonly item: StickerItem;
  readonly nx: number;
  readonly ny: number;
  readonly isMirrorCopy: boolean;
}

export const STICKER_CATALOG: readonly StickerDefinition[] = [
  { kind: 'bow', label: 'Pita' },
  { kind: 'heart', label: 'Hati' },
  { kind: 'flower', label: 'Bunga' },
  { kind: 'cherry', label: 'Ceri' },
  { kind: 'butterfly', label: 'Kupu' },
  { kind: 'crown', label: 'Mahkota' },
  { kind: 'sparkle', label: 'Kilau' },
  { kind: 'star', label: 'Bintang' },
  { kind: 'cloud', label: 'Awan' },
  { kind: 'glasses', label: 'Kacamata' },
  { kind: 'stamp-xoxo', label: 'XOXO' },
  { kind: 'stamp-bestie', label: 'BESTIE' },
];

export const STICKER_COLORS: readonly StickerColorOption[] = [
  { hex: '#F28BA8', label: 'Pink Pita' },
  { hex: '#D93848', label: 'Merah Ceri' },
  { hex: '#F2C14E', label: 'Kuning Mentega' },
  { hex: '#8EC5E8', label: 'Biru Langit' },
  { hex: '#FFFDF7', label: 'Putih Krim' },
  { hex: '#231A16', label: 'Tinta Gelap' },
];

const BASE_STICKER_RADIUS = 58;

export function clampStickerCoord(v: number): number {
  if (Number.isNaN(v)) return 0.5;
  if (v < 0.04) return 0.04;
  if (v > 0.96) return 0.96;
  return v;
}

export function expandStickersForRender(
  stickers: readonly StickerItem[],
  layout: LayoutSpec,
  mirrorTwin: boolean,
): readonly RenderStickerInstance[] {
  const result: RenderStickerInstance[] = [];

  for (const item of stickers) {
    const nx = clampStickerCoord(item.nx);
    const ny = clampStickerCoord(item.ny);
    result.push({ item, nx, ny, isMirrorCopy: false });

    if (layout.duplicateHalf && mirrorTwin) {
      const twinNx = nx < 0.5 ? clampStickerCoord(nx + 0.5) : clampStickerCoord(nx - 0.5);
      result.push({ item, nx: twinNx, ny, isMirrorCopy: true });
    }
  }

  return result;
}

export function hitTestStickerInstance(
  stickers: readonly StickerItem[],
  layout: LayoutSpec,
  nx: number,
  ny: number,
  mirrorTwin = false,
): RenderStickerInstance | null {
  const px = nx * layout.canvasWidth;
  const py = ny * layout.canvasHeight;
  const instances = expandStickersForRender(stickers, layout, mirrorTwin);

  for (let i = instances.length - 1; i >= 0; i -= 1) {
    const inst = instances[i]!;
    const cx = inst.nx * layout.canvasWidth;
    const cy = inst.ny * layout.canvasHeight;
    const radius = BASE_STICKER_RADIUS * inst.item.scale * 1.15;
    if (Math.hypot(px - cx, py - cy) <= radius) {
      return inst;
    }
  }

  return null;
}

export function hitTestSticker(
  stickers: readonly StickerItem[],
  layout: LayoutSpec,
  nx: number,
  ny: number,
  mirrorTwin = false,
): string | null {
  return hitTestStickerInstance(stickers, layout, nx, ny, mirrorTwin)?.item.id ?? null;
}

function drawRoundedPill(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, r);
  } else {
    ctx.rect(x, y, w, h);
  }
}

function drawVectorShape(ctx: CanvasRenderingContext2D, item: StickerItem): void {
  const color = item.color;
  const stroke = color === '#231A16' ? '#FFFDF7' : '#231A16';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  switch (item.kind) {
    case 'bow': {
      ctx.fillStyle = color;
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 4;
      // Left and right ribbon tails
      ctx.beginPath();
      ctx.moveTo(-6, 8);
      ctx.quadraticCurveTo(-24, 24, -30, 44);
      ctx.lineTo(-14, 38);
      ctx.lineTo(-4, 14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(6, 8);
      ctx.quadraticCurveTo(24, 24, 30, 44);
      ctx.lineTo(14, 38);
      ctx.lineTo(4, 14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Left and right ribbon loops
      ctx.beginPath();
      ctx.moveTo(-4, 0);
      ctx.bezierCurveTo(-48, -36, -54, 24, -4, 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(4, 0);
      ctx.bezierCurveTo(48, -36, 54, 24, 4, 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Center knot
      ctx.beginPath();
      ctx.arc(0, 4, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'heart': {
      ctx.fillStyle = color;
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, 38);
      ctx.bezierCurveTo(-56, 4, -46, -42, 0, -14);
      ctx.bezierCurveTo(46, -42, 56, 4, 0, 38);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Gloss highlight dot
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.beginPath();
      ctx.ellipse(-18, -12, 8, 5, -0.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'flower': {
      ctx.fillStyle = color;
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 3.5;
      for (let i = 0; i < 6; i += 1) {
        const angle = (i * Math.PI) / 3;
        ctx.save();
        ctx.rotate(angle);
        ctx.beginPath();
        ctx.ellipse(0, -24, 15, 21, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = '#F2C14E';
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'cherry': {
      // Stems and leaf
      ctx.strokeStyle = '#3B6E44';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-20, 14);
      ctx.quadraticCurveTo(-14, -22, 4, -36);
      ctx.quadraticCurveTo(22, -20, 22, 16);
      ctx.stroke();

      ctx.fillStyle = '#5CA066';
      ctx.strokeStyle = '#231A16';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(22, -30, 16, 8, -0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Two berries
      ctx.fillStyle = color;
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 3.5;
      for (const [bx, by] of [
        [-22, 20],
        [22, 22],
      ] as const) {
        ctx.beginPath();
        ctx.arc(bx, by, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.beginPath();
        ctx.arc(bx - 6, by - 6, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = color;
      }
      break;
    }

    case 'butterfly': {
      ctx.fillStyle = color;
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 3.5;
      for (const dir of [-1, 1] as const) {
        ctx.beginPath();
        ctx.ellipse(dir * 24, -12, 24, 18, dir * 0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(dir * 18, 16, 16, 13, -dir * 0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = stroke;
      drawRoundedPill(ctx, -4, -22, 8, 46, 4);
      ctx.fill();
      break;
    }

    case 'crown': {
      ctx.fillStyle = color;
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-40, 26);
      ctx.lineTo(-46, -18);
      ctx.lineTo(-18, 4);
      ctx.lineTo(0, -28);
      ctx.lineTo(18, 4);
      ctx.lineTo(46, -18);
      ctx.lineTo(40, 26);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'sparkle': {
      ctx.fillStyle = color;
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(0, -44);
      ctx.quadraticCurveTo(6, -6, 44, 0);
      ctx.quadraticCurveTo(6, 6, 0, 44);
      ctx.quadraticCurveTo(-6, 6, -44, 0);
      ctx.quadraticCurveTo(-6, -6, 0, -44);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'star': {
      ctx.fillStyle = color;
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      for (let i = 0; i < 10; i += 1) {
        const r = i % 2 === 0 ? 44 : 20;
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'cloud': {
      ctx.fillStyle = color;
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(-22, 6, 18, Math.PI * 0.5, Math.PI * 1.5);
      ctx.arc(-4, -10, 22, Math.PI, Math.PI * 1.9);
      ctx.arc(22, -2, 18, Math.PI * 1.2, Math.PI * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'glasses': {
      ctx.fillStyle = '#1D1D1F';
      ctx.strokeStyle = color;
      ctx.lineWidth = 6;
      drawRoundedPill(ctx, -50, -16, 42, 32, 12);
      ctx.fill();
      ctx.stroke();
      drawRoundedPill(ctx, 8, -16, 42, 32, 12);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-8, -2);
      ctx.lineTo(8, -2);
      ctx.stroke();
      break;
    }

    case 'stamp-xoxo':
    case 'stamp-bestie': {
      const label = item.kind === 'stamp-xoxo' ? 'XOXO' : 'BESTIE';
      const ink = color === '#FFFDF7' || color === '#F2C14E' || color === '#8EC5E8' ? '#231A16' : '#FFFDF7';
      ctx.fillStyle = color;
      ctx.strokeStyle = '#231A16';
      ctx.lineWidth = 3.5;
      drawRoundedPill(ctx, -64, -24, 128, 48, 24);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = ink;
      ctx.font = '800 26px "Inter", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, 0, 1);
      break;
    }

    case 'custom-text': {
      const text = (item.customText ?? '').trim();
      if (!text) break;
      ctx.font = '700 56px "Apple Color Emoji", "Segoe UI Emoji", "Inter", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = color;
      ctx.fillText(text, 0, 2);
      break;
    }
  }
}

export function drawStickers(
  ctx: CanvasRenderingContext2D,
  stickers: readonly StickerItem[],
  layout: LayoutSpec,
  options: { mirrorTwin: boolean; selectedId: string | null; includeSelection: boolean },
): void {
  const instances = expandStickersForRender(stickers, layout, options.mirrorTwin);

  for (const inst of instances) {
    const cx = inst.nx * layout.canvasWidth;
    const cy = inst.ny * layout.canvasHeight;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((inst.item.rotation * Math.PI) / 180);
    ctx.scale(inst.item.scale, inst.item.scale);

    drawVectorShape(ctx, inst.item);

    if (options.includeSelection && !inst.isMirrorCopy && options.selectedId === inst.item.id) {
      ctx.strokeStyle = '#C92A2A';
      ctx.lineWidth = 3 / Math.max(0.5, inst.item.scale);
      ctx.setLineDash([8, 6]);
      drawRoundedPill(ctx, -68, -54, 136, 108, 16);
      ctx.stroke();
    }

    ctx.restore();
  }
}

export function createStickerIconCanvas(kind: Exclude<StickerKind, 'custom-text'>, color: string): string {
  const canvas = document.createElement('canvas');
  canvas.width = 72;
  canvas.height = 72;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.translate(36, 36);
  ctx.scale(0.48, 0.48);
  drawVectorShape(ctx, {
    id: 'preview',
    kind,
    nx: 0.5,
    ny: 0.5,
    scale: 1,
    rotation: 0,
    color,
  });
  return canvas.toDataURL('image/png');
}
