import type { LayoutSpec, StickerCategoryId, StickerItem } from './types';

export interface StickerCategory {
  readonly id: StickerCategoryId;
  readonly label: string;
}

export interface EmojiStickerDef {
  readonly emoji: string;
  readonly label: string;
  readonly category: StickerCategoryId;
}

export interface RenderStickerInstance {
  readonly item: StickerItem;
  readonly nx: number;
  readonly ny: number;
  readonly isMirrorCopy: boolean;
}

export const STICKER_CATEGORIES: readonly StickerCategory[] = [
  { id: 'populer', label: 'Populer' },
  { id: 'lucu', label: 'Lucu' },
  { id: 'gaya', label: 'Gaya' },
  { id: 'cinta', label: 'Cinta' },
  { id: 'pesta', label: 'Pesta' },
];

export const EMOJI_STICKERS: readonly EmojiStickerDef[] = [
  // Populer (12)
  { emoji: '🎀', label: 'Pita', category: 'populer' },
  { emoji: '✨', label: 'Kilau', category: 'populer' },
  { emoji: '💖', label: 'Hati Kilau', category: 'populer' },
  { emoji: '🍒', label: 'Ceri', category: 'populer' },
  { emoji: '🦋', label: 'Kupu-kupu', category: 'populer' },
  { emoji: '👑', label: 'Mahkota', category: 'populer' },
  { emoji: '🕶️', label: 'Kacamata', category: 'populer' },
  { emoji: '💋', label: 'Ciuman', category: 'populer' },
  { emoji: '🌸', label: 'Sakura', category: 'populer' },
  { emoji: '🧸', label: 'Beruang', category: 'populer' },
  { emoji: '🫶', label: 'Heart Hand', category: 'populer' },
  { emoji: '🪩', label: 'Bola Disko', category: 'populer' },

  // Lucu (12)
  { emoji: '🐱', label: 'Kucing', category: 'lucu' },
  { emoji: '🐰', label: 'Kelinci', category: 'lucu' },
  { emoji: '🐣', label: 'Anak Ayam', category: 'lucu' },
  { emoji: '🐶', label: 'Anjing', category: 'lucu' },
  { emoji: '🐼', label: 'Panda', category: 'lucu' },
  { emoji: '🐸', label: 'Katak', category: 'lucu' },
  { emoji: '🍓', label: 'Stroberi', category: 'lucu' },
  { emoji: '🍑', label: 'Persik', category: 'lucu' },
  { emoji: '🧁', label: 'Cupcake', category: 'lucu' },
  { emoji: '🍰', label: 'Kue', category: 'lucu' },
  { emoji: '🍦', label: 'Es Krim', category: 'lucu' },
  { emoji: '🫧', label: 'Gelembung', category: 'lucu' },

  // Gaya (12)
  { emoji: '📸', label: 'Kamera', category: 'gaya' },
  { emoji: '🎞️', label: 'Roll Film', category: 'gaya' },
  { emoji: '💿', label: 'CD Y2K', category: 'gaya' },
  { emoji: '🎧', label: 'Headphone', category: 'gaya' },
  { emoji: '🪽', label: 'Sayap', category: 'gaya' },
  { emoji: '💎', label: 'Berlian', category: 'gaya' },
  { emoji: '⭐', label: 'Bintang', category: 'gaya' },
  { emoji: '🌙', label: 'Bulan Sabit', category: 'gaya' },
  { emoji: '☁️', label: 'Awan', category: 'gaya' },
  { emoji: '⚡', label: 'Petir', category: 'gaya' },
  { emoji: '🔥', label: 'Api', category: 'gaya' },
  { emoji: '🪄', label: 'Tongkat Ajaib', category: 'gaya' },

  // Cinta (12)
  { emoji: '🩷', label: 'Hati Pink', category: 'cinta' },
  { emoji: '❤️‍🔥', label: 'Hati Api', category: 'cinta' },
  { emoji: '💘', label: 'Panah Cinta', category: 'cinta' },
  { emoji: '💝', label: 'Kado Hati', category: 'cinta' },
  { emoji: '🤍', label: 'Hati Putih', category: 'cinta' },
  { emoji: '💌', label: 'Surat Cinta', category: 'cinta' },
  { emoji: '🌹', label: 'Mawar', category: 'cinta' },
  { emoji: '🌷', label: 'Tulip', category: 'cinta' },
  { emoji: '💐', label: 'Buket', category: 'cinta' },
  { emoji: '💍', label: 'Cincin', category: 'cinta' },
  { emoji: '🥰', label: 'Salting', category: 'cinta' },
  { emoji: '😘', label: 'Kecup', category: 'cinta' },

  // Pesta (12)
  { emoji: '🥳', label: 'Pesta', category: 'pesta' },
  { emoji: '🎉', label: 'Konfeti', category: 'pesta' },
  { emoji: '🎈', label: 'Balon', category: 'pesta' },
  { emoji: '🥂', label: 'Cheers', category: 'pesta' },
  { emoji: '🎂', label: 'Ulang Tahun', category: 'pesta' },
  { emoji: '🌈', label: 'Pelangi', category: 'pesta' },
  { emoji: '🍀', label: 'Semanggi', category: 'pesta' },
  { emoji: '🎵', label: 'Musik', category: 'pesta' },
  { emoji: '✌️', label: 'Peace', category: 'pesta' },
  { emoji: '😎', label: 'Keren', category: 'pesta' },
  { emoji: '😜', label: 'Melet', category: 'pesta' },
  { emoji: '🥹', label: 'Terharu', category: 'pesta' },
];

export function getEmojiStickersByCategory(category: StickerCategoryId): readonly EmojiStickerDef[] {
  return EMOJI_STICKERS.filter((item) => item.category === category);
}

const BASE_STICKER_RADIUS = 56;
const EMOJI_DETECT_RE = /\p{Extended_Pictographic}/u;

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

function drawRoundedBox(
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

function drawStickerGlyph(ctx: CanvasRenderingContext2D, text: string): void {
  const clean = text.trim();
  if (!clean) return;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Soft lifted sticker shadow gives every emoji physical depth on 4R photo paper.
  ctx.shadowColor = 'rgba(18, 14, 12, 0.28)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 5;

  if (EMOJI_DETECT_RE.test(clean)) {
    ctx.font = '700 78px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", "Inter", sans-serif';
    ctx.fillStyle = '#1D1D1F';
    ctx.fillText(clean, 0, 4);
    return;
  }

  // Plain short word typed by user (e.g. "BESTIE", "XOXO"): crisp white die-cut sticker lettering.
  ctx.font = '800 44px "Inter", sans-serif';
  ctx.strokeStyle = '#FFFDF9';
  ctx.lineWidth = 12;
  if (typeof ctx.strokeText === 'function') {
    ctx.strokeText(clean, 0, 2);
  }
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.fillStyle = '#1D1D1F';
  ctx.fillText(clean, 0, 2);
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

    drawStickerGlyph(ctx, inst.item.text);

    if (options.includeSelection && !inst.isMirrorCopy && options.selectedId === inst.item.id) {
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 0;
      ctx.strokeStyle = '#C92A2A';
      ctx.lineWidth = 3 / Math.max(0.5, inst.item.scale);
      ctx.setLineDash([8, 6]);
      drawRoundedBox(ctx, -64, -56, 128, 112, 18);
      ctx.stroke();
    }

    ctx.restore();
  }
}
