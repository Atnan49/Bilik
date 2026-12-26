import {
  drawBarcode,
  drawBotanicalLeafSprig,
  drawCelestialSunburst,
  drawCherryCluster,
  drawChromeButterfly,
  drawCircle,
  drawCircularInkStamp,
  drawComicBurst,
  drawCopperRivet,
  drawCrescentMoon,
  drawDetailedSatinBow,
  drawDiscoBall,
  drawEmbroideredPatch,
  drawHeart,
  drawLipstickKiss,
  drawLunarPhasesRow,
  drawMiniPostageStamp,
  drawPaperclip,
  drawPastryIcon,
  drawPixelCursor,
  drawPixelIcon,
  drawPressedFlower,
  drawRetroWindowBtn,
  drawScallopBadge,
  drawSparkleStar,
  drawStampBorder,
  drawWashiTape,
  drawWaxSeal,
  drawZaggedReceiptEdge,
  traceRoundedRect,
  traceTicketNotchRect,
} from './template-art';
import {
  applyDenimTexture,
  applyHalftoneOverlay,
  applyMetallicFoil,
  applyPaperGrain,
  applyWovenGingham,
  drawFilmHalationOverlay,
} from './template-textures';
import type { LayoutSpec, SlotRect, TemplateId, TemplateSpec, TitleBand } from './types';

export const TEMPLATES: readonly TemplateSpec[] = [
  {
    id: 'love-letter',
    name: 'Love Letter',
    subtitle: 'Amplop airmail, segel lilin & prangko',
    swatchPrimary: '#F7EFE2',
    swatchSecondary: '#B32134',
    style: 'love-letter',
  },
  {
    id: 'coquette-lace',
    name: 'Berry Coquette',
    subtitle: 'Renda mutiara, pita satin & ceri',
    swatchPrimary: '#FCE4EE',
    swatchSecondary: '#D63D72',
    style: 'coquette',
  },
  {
    id: 'scrapbook-tape',
    name: 'Doodle Diary',
    subtitle: 'Coretan spidol, washi tape & klip',
    swatchPrimary: '#FBF3E0',
    swatchSecondary: '#E46648',
    style: 'scrapbook',
  },
  {
    id: 'y2k-aura',
    name: 'Y2K Chrome Pop',
    subtitle: 'Foil holo, kupu krom & bintang',
    swatchPrimary: '#E5D9FF',
    swatchSecondary: '#587BFF',
    style: 'y2k',
  },
  {
    id: 'film-35mm',
    name: 'Kodak 35mm',
    subtitle: 'Grain analog, halation & DX code',
    swatchPrimary: '#141110',
    swatchSecondary: '#F29F38',
    style: 'film',
  },
  {
    id: 'bakery-ticket',
    name: 'Sweet Bakery',
    subtitle: 'Kafe karamel, tiket & cap stempel',
    swatchPrimary: '#F6E7CF',
    swatchSecondary: '#8B4A23',
    style: 'bakery',
  },
  {
    id: 'kiss-cherries',
    name: 'Kiss & Cherries',
    subtitle: 'Cap lipstik, ceri & bingkai prangko',
    swatchPrimary: '#FFF2F4',
    swatchSecondary: '#C91D3A',
    style: 'kiss',
  },
  {
    id: 'comic-pop',
    name: 'Pop-Art Zine',
    subtitle: 'Halftone komik, burst & tinta tebal',
    swatchPrimary: '#FFD638',
    swatchSecondary: '#E52521',
    style: 'comic',
  },
  {
    id: 'pressed-garden',
    name: 'Pressed Garden',
    subtitle: 'Bunga kering botani & garis emas',
    swatchPrimary: '#F3EFE4',
    swatchSecondary: '#5F845B',
    style: 'garden',
  },
  {
    id: 'magazine-cover',
    name: 'Vogue Editorial',
    subtitle: 'Sampul majalah mode & barcode',
    swatchPrimary: '#F6F2E9',
    swatchSecondary: '#C81D25',
    style: 'magazine',
  },
  {
    id: 'retro-os',
    name: 'Pixel OS 98',
    subtitle: 'Jendela 3D 98, scrollbar & pixel art',
    swatchPrimary: '#C8CCD0',
    swatchSecondary: '#0A248A',
    style: 'retro-os',
  },
  {
    id: 'receipt-thermal',
    name: 'Tokyo Ticket',
    subtitle: 'Tiket sobek, cap merah & barcode',
    swatchPrimary: '#F8F5EC',
    swatchSecondary: '#1B1B1F',
    style: 'receipt',
  },
  {
    id: 'arcade-neon',
    name: 'Disco Fever',
    subtitle: 'Bola disko faset, bokeh & bintang',
    swatchPrimary: '#151030',
    swatchSecondary: '#FF62B8',
    style: 'disco',
  },
  {
    id: 'denim-rivets',
    name: 'Denim Patch',
    subtitle: 'Twill indigo, patch bordir & paku',
    swatchPrimary: '#203756',
    swatchSecondary: '#E8B24B',
    style: 'denim',
  },
  {
    id: 'diner-checker',
    name: 'Retro Diner',
    subtitle: 'Catur 50an, marquee neon & ceri',
    swatchPrimary: '#FFF3DC',
    swatchSecondary: '#D62828',
    style: 'checker',
  },
  {
    id: 'tarot-night',
    name: 'Celestial Tarot',
    subtitle: 'Lengkung emas, matahari & fase bulan',
    swatchPrimary: '#0E142C',
    swatchSecondary: '#F3CF7A',
    style: 'tarot',
  },
];

export function getTemplate(id: TemplateId): TemplateSpec {
  const found = TEMPLATES.find((item) => item.id === id);
  return found ?? TEMPLATES[0]!;
}

export function getAdjacentTemplateIds(id: TemplateId): {
  readonly prev: TemplateId;
  readonly next: TemplateId;
  readonly index: number;
  readonly total: number;
} {
  const total = TEMPLATES.length;
  const rawIdx = TEMPLATES.findIndex((item) => item.id === id);
  const index = rawIdx >= 0 ? rawIdx : 0;
  const prev = TEMPLATES[(index - 1 + total) % total]!.id;
  const next = TEMPLATES[(index + 1) % total]!.id;
  return { prev, next, index, total };
}

function getColumnRanges(
  layout: LayoutSpec,
): readonly { x: number; width: number; column: 0 | 1 }[] {
  if (layout.isDoubleStrip) {
    const half = layout.canvasWidth / 2;
    return [
      { x: 0, width: half, column: 0 },
      { x: half, width: half, column: 1 },
    ];
  }
  return [{ x: 0, width: layout.canvasWidth, column: 0 }];
}

/** Defines distinct photo window silhouettes (arch, ticket-notch, capsule, film gate, sharp). */
export function traceSlotShape(
  ctx: CanvasRenderingContext2D,
  slot: SlotRect,
  template: TemplateSpec,
  pad = 0,
): void {
  const x = slot.x - pad;
  const y = slot.y - pad;
  const w = slot.width + pad * 2;
  const h = slot.height + pad * 2;

  if (template.style === 'coquette' || template.style === 'tarot') {
    const topArch = Math.min(92, Math.round(w * 0.19)) + pad;
    const bottomR = 16 + Math.max(0, pad);
    traceRoundedRect(ctx, x, y, w, h, [topArch, topArch, bottomR, bottomR]);
    return;
  }

  if (template.style === 'bakery' || template.style === 'receipt') {
    traceTicketNotchRect(ctx, x, y, w, h, Math.max(10, 16 + pad * 0.4));
    return;
  }

  if (template.style === 'y2k') {
    traceRoundedRect(ctx, x, y, w, h, 30 + Math.max(0, pad));
    return;
  }

  if (template.style === 'disco' || template.style === 'checker') {
    traceRoundedRect(ctx, x, y, w, h, 18 + Math.max(0, pad));
    return;
  }

  if (template.style === 'love-letter' || template.style === 'garden' || template.style === 'film') {
    traceRoundedRect(ctx, x, y, w, h, 8 + Math.max(0, pad));
    return;
  }

  ctx.beginPath();
  ctx.rect(x, y, w, h);
}

/** Applies clipping to the active canvas context for non-rectangular template photo windows. */
export function applySlotClip(
  ctx: CanvasRenderingContext2D,
  slot: SlotRect,
  template: TemplateSpec,
): void {
  if (
    template.style === 'coquette' ||
    template.style === 'tarot' ||
    template.style === 'bakery' ||
    template.style === 'receipt' ||
    template.style === 'y2k' ||
    template.style === 'disco' ||
    template.style === 'checker' ||
    template.style === 'love-letter' ||
    template.style === 'garden' ||
    template.style === 'film'
  ) {
    traceSlotShape(ctx, slot, template, 0);
    if (typeof ctx.clip === 'function') {
      ctx.clip();
    }
  }
}

function fitFontSize(
  ctx: CanvasRenderingContext2D,
  text: string,
  baseSize: number,
  minSize: number,
  fontTemplate: (size: number) => string,
  maxWidth: number,
): number {
  let size = baseSize;
  while (size > minSize) {
    ctx.font = fontTemplate(size);
    if (ctx.measureText(text).width <= maxWidth) return size;
    size -= 3;
  }
  ctx.font = fontTemplate(minSize);
  return minSize;
}

/** Draws diagonal red/blue vintage airmail envelope stripes along all 4 outer borders. */
function drawAirmailBorder(
  ctx: CanvasRenderingContext2D,
  x: number,
  w: number,
  h: number,
): void {
  const stripeW = 11;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, 0, w, h);
  if (typeof ctx.clip === 'function') ctx.clip();

  // Top & bottom airmail ribbons
  const step = 32;
  for (let px = x - 16; px < x + w + 16; px += step) {
    const color = Math.floor((px - x) / step) % 2 === 0 ? '#C92A3E' : '#2D5DA1';
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(px, 0);
    ctx.lineTo(px + 17, 0);
    ctx.lineTo(px + 9, stripeW);
    ctx.lineTo(px - 8, stripeW);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(px, h - stripeW);
    ctx.lineTo(px + 17, h - stripeW);
    ctx.lineTo(px + 9, h);
    ctx.lineTo(px - 8, h);
    ctx.closePath();
    ctx.fill();
  }

  // Left & right airmail edge ribbons
  const vStep = 34;
  for (let py = stripeW; py < h - stripeW; py += vStep) {
    const color = Math.floor(py / vStep) % 2 === 0 ? '#2D5DA1' : '#C92A3E';
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, py);
    ctx.lineTo(x + stripeW, py + 8);
    ctx.lineTo(x + stripeW, py + 24);
    ctx.lineTo(x, py + 16);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(x + w - stripeW, py + 8);
    ctx.lineTo(x + w, py);
    ctx.lineTo(x + w, py + 16);
    ctx.lineTo(x + w - stripeW, py + 24);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

export function drawTemplateBackground(
  ctx: CanvasRenderingContext2D,
  layout: LayoutSpec,
  template: TemplateSpec,
): void {
  const cols = getColumnRanges(layout);
  const h = layout.canvasHeight;

  ctx.save();

  for (const col of cols) {
    const isInverted = layout.isDoubleStrip && col.column === 1;

    if (template.style === 'love-letter') {
      ctx.fillStyle = '#F7EFE2';
      ctx.fillRect(col.x, 0, col.width, h);
      applyPaperGrain(ctx, col.x, 0, col.width, h, 'warm', 0.95);
      drawAirmailBorder(ctx, col.x, col.width, h);

      // Subtle blush-cream letterhead lines down the edges
      ctx.strokeStyle = 'rgba(179, 33, 52, 0.14)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(col.x + 18, 20, col.width - 36, h - 40);

      // Header script & tiny scattered hearts along side margins
      ctx.fillStyle = '#8F2938';
      ctx.font = '700 13px "IBM Plex Mono", monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('PAR AVION  ·  AIR MAIL', col.x + 28, 34);
      ctx.textAlign = 'right';
      ctx.fillText('WITH LOVE ♥', col.x + col.width - 28, 34);

      for (let y = 140; y < h - 100; y += 220) {
        drawHeart(ctx, col.x + 28, y, 8, 'rgba(201, 42, 62, 0.45)', undefined, -0.2);
        drawHeart(ctx, col.x + col.width - 28, y + 90, 7, 'rgba(45, 93, 161, 0.35)', undefined, 0.2);
      }
      continue;
    }

    if (template.style === 'coquette') {
      applyWovenGingham(
        ctx,
        col.x,
        0,
        col.width,
        h,
        '#FFF3F7',
        'rgba(244, 152, 186, 0.25)',
        'rgba(232, 114, 156, 0.28)',
        42,
      );
      applyPaperGrain(ctx, col.x, 0, col.width, h, 'pastel', 0.55);

      // Scalloped white eyelet lace framing both vertical sides + top/bottom
      for (let y = 18; y < h - 8; y += 30) {
        drawCircle(ctx, col.x + 12, y, 16, '#FFFFFF');
        drawCircle(ctx, col.x + 12, y, 4.2, '#F7CBE0');
        drawCircle(ctx, col.x + col.width - 12, y, 16, '#FFFFFF');
        drawCircle(ctx, col.x + col.width - 12, y, 4.2, '#F7CBE0');
      }
      for (let x = col.x + 24; x < col.x + col.width - 16; x += 30) {
        drawCircle(ctx, x, 11, 13, '#FFFFFF');
        drawCircle(ctx, x, 11, 3.4, '#F7CBE0');
        drawCircle(ctx, x, h - 11, 13, '#FFFFFF');
        drawCircle(ctx, x, h - 11, 3.4, '#F7CBE0');
      }
      continue;
    }

    if (template.style === 'scrapbook') {
      ctx.fillStyle = '#FBF3E0';
      ctx.fillRect(col.x, 0, col.width, h);
      applyPaperGrain(ctx, col.x, 0, col.width, h, 'warm', 0.9);

      // Authentic blue graph-notebook grid + red margin line + binder punch holes
      ctx.strokeStyle = 'rgba(92, 132, 168, 0.2)';
      ctx.lineWidth = 1.4;
      for (let x = col.x + 28; x < col.x + col.width; x += 32) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = 28; y < h; y += 32) {
        ctx.beginPath();
        ctx.moveTo(col.x, y);
        ctx.lineTo(col.x + col.width, y);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(228, 102, 72, 0.45)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(col.x + 38, 0);
      ctx.lineTo(col.x + 38, h);
      ctx.stroke();

      // Notebook loose-leaf punch holes down left edge
      for (let y = 120; y < h - 80; y += 260) {
        drawCircle(ctx, col.x + 19, y, 9, '#E4D8BE');
        ctx.strokeStyle = 'rgba(130, 112, 88, 0.45)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(col.x + 19, y, 9, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Lively handwritten diary margin doodles
      ctx.fillStyle = '#D95B43';
      ctx.font = '700 22px "Caveat", cursive';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('my fav moment ♡', col.x + 48, 30);
      ctx.fillStyle = '#4B749F';
      ctx.textAlign = 'right';
      ctx.fillText('xoxo ★', col.x + col.width - 28, 30);
      continue;
    }

    if (template.style === 'y2k') {
      applyMetallicFoil(ctx, col.x, 0, col.width, h);

      // Subtle Y2K cyber perspective grid + double silver bevel frame
      ctx.strokeStyle = 'rgba(94, 120, 212, 0.16)';
      ctx.lineWidth = 1.4;
      for (let x = col.x + 24; x < col.x + col.width; x += 44) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = 24; y < h; y += 44) {
        ctx.beginPath();
        ctx.moveTo(col.x, y);
        ctx.lineTo(col.x + col.width, y);
        ctx.stroke();
      }

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = 3;
      traceRoundedRect(ctx, col.x + 14, 14, col.width - 28, h - 28, 24);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(72, 96, 178, 0.45)';
      ctx.lineWidth = 1.5;
      traceRoundedRect(ctx, col.x + 20, 20, col.width - 40, h - 40, 20);
      ctx.stroke();

      // Top cyber pill tag
      ctx.fillStyle = '#2B355C';
      ctx.font = '800 13px "Syne", "Inter", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('✦  2000s CYBER ARCHIVE  ·  SO ICONIC  ✦', col.x + col.width / 2, 34);
      continue;
    }

    if (template.style === 'film') {
      ctx.fillStyle = '#141110';
      ctx.fillRect(col.x, 0, col.width, h);
      applyPaperGrain(ctx, col.x, 0, col.width, h, 'dark', 0.9);

      // Authentic backlit 35mm sprocket holes with recessed shadow rim
      for (let y = 22; y < h - 22; y += 58) {
        for (const sx of [col.x + 12, col.x + col.width - 38]) {
          ctx.fillStyle = '#2E2925';
          traceRoundedRect(ctx, sx, y, 26, 36, 6);
          ctx.fill();
          ctx.strokeStyle = 'rgba(242, 169, 59, 0.22)';
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }
      }

      // Authentic Kodak-style yellow/amber film stock side rails + edge markings
      ctx.fillStyle = 'rgba(242, 159, 56, 0.4)';
      ctx.fillRect(col.x + 44, 0, 2, h);
      ctx.fillRect(col.x + col.width - 46, 0, 2, h);

      ctx.save();
      ctx.fillStyle = 'rgba(242, 179, 72, 0.78)';
      ctx.font = '700 13px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('KODAK 400TX  ·  SAFETY FILM  ·  5063', col.x + col.width / 2, 26);
      ctx.restore();
      continue;
    }

    if (template.style === 'bakery') {
      applyWovenGingham(
        ctx,
        col.x,
        0,
        col.width,
        h,
        '#FAF1DF',
        'rgba(216, 162, 98, 0.24)',
        'rgba(182, 118, 56, 0.24)',
        48,
      );
      applyPaperGrain(ctx, col.x, 0, col.width, h, 'kraft', 0.8);

      // Warm espresso-brown stitched café menu border
      ctx.save();
      ctx.strokeStyle = '#7A421E';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(col.x + 16, 16, col.width - 32, h - 32);
      ctx.setLineDash([8, 6]);
      ctx.strokeStyle = 'rgba(122, 66, 30, 0.45)';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(col.x + 24, 24, col.width - 48, h - 48);
      ctx.restore();

      ctx.fillStyle = '#6E3817';
      ctx.font = '700 14px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('✦  BILIK PATISSERIE · BAKED DAILY  ✦', col.x + col.width / 2, 36);
      continue;
    }

    if (template.style === 'kiss') {
      // Lush romantic rose-blush diagonal candy stripe backdrop so white stamp frames POP!
      ctx.fillStyle = '#FAD5DE';
      ctx.fillRect(col.x, 0, col.width, h);

      ctx.save();
      ctx.beginPath();
      ctx.rect(col.x, 0, col.width, h);
      if (typeof ctx.clip === 'function') ctx.clip();
      ctx.fillStyle = '#F5B9C9';
      const stripe = 36;
      for (let sx = col.x - h; sx < col.x + col.width + h; sx += stripe * 2) {
        ctx.beginPath();
        ctx.moveTo(sx, 0);
        ctx.lineTo(sx + stripe, 0);
        ctx.lineTo(sx + stripe + h * 0.55, h);
        ctx.lineTo(sx + h * 0.55, h);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      applyPaperGrain(ctx, col.x, 0, col.width, h, 'pastel', 0.65);

      // Bold scattered crimson lipstick kisses & glossy hearts peeking around margins
      for (let y = 92; y < h - 80; y += 210) {
        drawLipstickKiss(ctx, col.x + 24, y, 0.85, -0.35, 'rgba(201, 29, 58, 0.44)');
        drawLipstickKiss(ctx, col.x + col.width - 24, y + 105, 0.85, 0.3, 'rgba(201, 29, 58, 0.44)');
        drawHeart(ctx, col.x + 28, y + 110, 9.5, '#D92344', '#FFFFFF');
        drawHeart(ctx, col.x + col.width - 28, y + 12, 9.5, '#D92344', '#FFFFFF');
      }

      // Top playful cherry header ribbon
      ctx.fillStyle = '#A8102C';
      ctx.font = '700 24px "Caveat", cursive';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('kisses & cherries  ♡  xoxo', col.x + col.width / 2, 27);
      continue;
    }

    if (template.style === 'comic') {
      ctx.fillStyle = isInverted ? '#FF5E36' : '#FFD638';
      ctx.fillRect(col.x, 0, col.width, h);
      applyHalftoneOverlay(
        ctx,
        col.x,
        0,
        col.width,
        h,
        isInverted ? 'rgba(255, 224, 72, 0.45)' : 'rgba(229, 37, 33, 0.32)',
        16,
        3.4,
        0.85,
      );

      // Diagonal manga corner speed lines radiating from edges
      ctx.strokeStyle = 'rgba(20, 20, 20, 0.16)';
      ctx.lineWidth = 2.5;
      for (let y = 40; y < h; y += 90) {
        ctx.beginPath();
        ctx.moveTo(col.x, y);
        ctx.lineTo(col.x + 56, y - 16);
        ctx.moveTo(col.x + col.width, y + 30);
        ctx.lineTo(col.x + col.width - 56, y + 46);
        ctx.stroke();
      }

      // Bold inked comic page border
      ctx.strokeStyle = '#141414';
      ctx.lineWidth = 9;
      ctx.strokeRect(col.x + 12, 12, col.width - 24, h - 24);
      continue;
    }

    if (template.style === 'garden') {
      // Rich soft sage botanical parchment framing a warm cream herbarium sheet
      ctx.fillStyle = '#DCE6D4';
      ctx.fillRect(col.x, 0, col.width, h);
      ctx.fillStyle = '#F7F3E7';
      traceRoundedRect(ctx, col.x + 20, 20, col.width - 40, h - 40, 14);
      ctx.fill();
      applyPaperGrain(ctx, col.x, 0, col.width, h, 'warm', 0.95);

      // Fine antique-gold double herbarium border
      ctx.strokeStyle = 'rgba(154, 124, 68, 0.72)';
      ctx.lineWidth = 2.4;
      traceRoundedRect(ctx, col.x + 20, 20, col.width - 40, h - 40, 14);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(95, 132, 91, 0.45)';
      ctx.lineWidth = 1.4;
      traceRoundedRect(ctx, col.x + 27, 27, col.width - 54, h - 54, 10);
      ctx.stroke();

      // Lush eucalyptus & sage botanical sprigs sprouting along margins
      for (let y = 120; y < h - 90; y += 220) {
        drawBotanicalLeafSprig(ctx, col.x + 14, y, 96, 0.68, '#628B5D');
        drawBotanicalLeafSprig(ctx, col.x + col.width - 14, y + 95, 96, Math.PI - 0.68, '#769E6F');
      }

      ctx.fillStyle = '#3F603C';
      ctx.font = '700 13px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('✿  HERBARIUM ARCHIVE · PRESSED BLOOMS  ✿', col.x + col.width / 2, 37);
      continue;
    }

    if (template.style === 'magazine') {
      ctx.fillStyle = '#F5F0E6';
      ctx.fillRect(col.x, 0, col.width, h);
      applyPaperGrain(ctx, col.x, 0, col.width, h, 'newsprint', 0.85);

      // Bold high-fashion crimson top masthead banner
      ctx.fillStyle = '#C81D25';
      ctx.fillRect(col.x, 0, col.width, 40);
      ctx.fillStyle = '#FFFDF8';
      ctx.font = '800 19px "Syne", "Inter", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('BILIK VOGUE', col.x + 24, 21);
      ctx.font = '700 12px "IBM Plex Mono", monospace';
      ctx.textAlign = 'right';
      ctx.fillText('THE ICON ISSUE · 4R', col.x + col.width - 24, 21);

      // Crisp black editorial rule + bottom fashion footer ticker
      ctx.fillStyle = '#141414';
      ctx.fillRect(col.x + 18, 46, col.width - 36, 2.5);
      ctx.fillRect(col.x + 18, h - 32, col.width - 36, 2.5);
      ctx.font = '700 11px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('BEST DRESSED 2026  ★  SOLO & DUO EDITION  ★  COLLECTOR PRINT', col.x + col.width / 2, h - 16);

      // Vertical editorial side callouts along both margins
      ctx.save();
      ctx.translate(col.x + 22, h * 0.28);
      ctx.rotate(-Math.PI / 2);
      ctx.fillStyle = '#C81D25';
      ctx.font = '700 12px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('★ EXCLUSIVE COVER STORY ★', 0, 0);
      ctx.restore();

      ctx.save();
      ctx.translate(col.x + col.width - 22, h * 0.72);
      ctx.rotate(Math.PI / 2);
      ctx.fillStyle = '#141414';
      ctx.font = '700 12px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('PHOTOGRAPHED IN BILIK STUDIO', 0, 0);
      ctx.restore();
      continue;
    }

    if (template.style === 'retro-os') {
      // Classic teal Windows 98 wallpaper + subtle dithered grid
      ctx.fillStyle = '#007C7E';
      ctx.fillRect(col.x, 0, col.width, h);
      applyHalftoneOverlay(ctx, col.x, 0, col.width, h, 'rgba(255, 255, 255, 0.1)', 12, 1.2, 0.8);

      // Outer Win98 classic desktop window chrome
      ctx.fillStyle = '#C8CCD0';
      ctx.fillRect(col.x + 8, 8, col.width - 16, h - 16);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(col.x + 8, 8, col.width - 16, 4);
      ctx.fillRect(col.x + 8, 8, 4, h - 16);
      ctx.fillStyle = '#484C50';
      ctx.fillRect(col.x + 8, h - 12, col.width - 16, 4);
      ctx.fillRect(col.x + col.width - 12, 8, 4, h - 16);

      // Royal-blue-to-cyan titlebar
      const barX = col.x + 15;
      const barW = col.width - 30;
      const tbGrad = ctx.createLinearGradient(barX, 14, barX + barW, 14);
      tbGrad.addColorStop(0, '#0A248A');
      tbGrad.addColorStop(1, '#3B82C4');
      ctx.fillStyle = tbGrad;
      ctx.fillRect(barX, 14, barW, 28);

      drawPixelIcon(ctx, barX + 8, 21, 2.2, 'heart', '#FF7AB8');
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 13px "Silkscreen", "IBM Plex Mono", monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('BILIK_98.EXE', barX + 30, 28);

      drawRetroWindowBtn(ctx, barX + barW - 72, 17, 21, '_');
      drawRetroWindowBtn(ctx, barX + barW - 48, 17, 21, 'sq');
      drawRetroWindowBtn(ctx, barX + barW - 24, 17, 21, 'x');

      // Right-hand classic Win98 vertical scrollbar strip
      ctx.fillStyle = '#E0E2E5';
      ctx.fillRect(col.x + col.width - 32, 46, 16, h - 84);
      ctx.fillStyle = '#C0C4C8';
      ctx.fillRect(col.x + col.width - 31, 90, 14, 160);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(col.x + col.width - 31, 90, 14, 2);
      ctx.fillStyle = '#505458';
      ctx.fillRect(col.x + col.width - 31, 248, 14, 2);

      // Bottom retro taskbar with raised Start button & clock
      ctx.fillStyle = '#B8BCC0';
      ctx.fillRect(col.x + 15, h - 36, col.width - 30, 22);
      ctx.fillStyle = '#D4D8DC';
      ctx.fillRect(col.x + 18, h - 34, 62, 18);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(col.x + 18, h - 34, 62, 2);
      ctx.fillRect(col.x + 18, h - 34, 2, 18);
      ctx.fillStyle = '#484C50';
      ctx.fillRect(col.x + 18, h - 18, 62, 2);
      ctx.fillRect(col.x + 78, h - 34, 2, 18);
      ctx.fillStyle = '#141414';
      ctx.font = '700 10px "Silkscreen", "IBM Plex Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText('START', col.x + 25, h - 25);
      ctx.font = '400 10px "Silkscreen", "IBM Plex Mono", monospace';
      ctx.fillText('BILIK_98 · 300DPI', col.x + 90, h - 25);
      ctx.textAlign = 'right';
      ctx.fillText('12:00', col.x + col.width - 22, h - 25);
      continue;
    }

    if (template.style === 'receipt') {
      ctx.fillStyle = '#F4ECDA';
      ctx.fillRect(col.x, 0, col.width, h);
      applyPaperGrain(ctx, col.x, 0, col.width, h, 'newsprint', 0.95);
      drawZaggedReceiptEdge(ctx, col.x, col.width, h, 13, true, '#D5CCB8');
      drawZaggedReceiptEdge(ctx, col.x, col.width, h, 13, false, '#D5CCB8');

      // Bold ink-black & vermilion Tokyo Express header ticket band
      ctx.fillStyle = '#1B1B1F';
      ctx.fillRect(col.x + 18, 17, col.width - 36, 26);
      ctx.fillStyle = '#C92A2A';
      ctx.fillRect(col.x + col.width - 144, 17, 126, 26);

      ctx.fillStyle = '#FAF5E8';
      ctx.font = '700 13px "IBM Plex Mono", monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('★ TOKYO EXPRESS · 04R', col.x + 28, 30);
      ctx.textAlign = 'center';
      ctx.fillText('ADMIT TWO', col.x + col.width - 81, 30);

      // Perforated side ticket stub serial ticks + semicircular midpoint punch-outs
      ctx.strokeStyle = 'rgba(27, 27, 31, 0.28)';
      ctx.lineWidth = 1.5;
      for (let ty = 70; ty < h - 60; ty += 28) {
        ctx.beginPath();
        ctx.moveTo(col.x + 12, ty);
        ctx.lineTo(col.x + 22, ty);
        ctx.moveTo(col.x + col.width - 22, ty);
        ctx.lineTo(col.x + col.width - 12, ty);
        ctx.stroke();
      }
      drawCircle(ctx, col.x, h * 0.5, 17, '#D5CCB8');
      drawCircle(ctx, col.x + col.width, h * 0.5, 17, '#D5CCB8');
      continue;
    }

    if (template.style === 'disco') {
      // Deep midnight club indigo + vibrant party bokeh + diagonal spotlight beams
      const bg = ctx.createLinearGradient(col.x, 0, col.x + col.width, h);
      bg.addColorStop(0, '#120A2A');
      bg.addColorStop(0.5, '#2A124C');
      bg.addColorStop(1, '#110B26');
      ctx.fillStyle = bg;
      ctx.fillRect(col.x, 0, col.width, h);
      applyPaperGrain(ctx, col.x, 0, col.width, h, 'dark', 0.7);

      // Diagonal disco light rays fanning from top-right disco ball
      ctx.save();
      ctx.beginPath();
      ctx.rect(col.x, 0, col.width, h);
      if (typeof ctx.clip === 'function') ctx.clip();
      const beamColors = [
        'rgba(255, 98, 184, 0.14)',
        'rgba(255, 224, 118, 0.12)',
        'rgba(116, 228, 255, 0.13)',
      ];
      for (let b = 0; b < 3; b += 1) {
        ctx.fillStyle = beamColors[b]!;
        ctx.beginPath();
        ctx.moveTo(col.x + col.width - 54, 62);
        ctx.lineTo(col.x - 40, h * (0.28 + b * 0.3));
        ctx.lineTo(col.x + col.width * (0.22 + b * 0.24), h);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      if (typeof ctx.createRadialGradient === 'function') {
        const bokehs: readonly [number, number, number, string][] = [
          [col.x + col.width * 0.16, h * 0.12, 150, 'rgba(255, 98, 184, 0.38)'],
          [col.x + col.width * 0.88, h * 0.34, 170, 'rgba(255, 214, 102, 0.32)'],
          [col.x + col.width * 0.2, h * 0.76, 160, 'rgba(116, 224, 255, 0.32)'],
          [col.x + col.width * 0.82, h * 0.9, 150, 'rgba(255, 98, 184, 0.36)'],
        ];
        for (const [bx, by, br, c] of bokehs) {
          const g = ctx.createRadialGradient(bx, by, 6, bx, by, br);
          g.addColorStop(0, c);
          g.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = g;
          ctx.fillRect(col.x, 0, col.width, h);
        }
      }

      // Metallic gold-pink double marquee border + bright twinkling disco stars
      ctx.strokeStyle = 'rgba(255, 224, 150, 0.8)';
      ctx.lineWidth = 3;
      traceRoundedRect(ctx, col.x + 15, 15, col.width - 30, h - 30, 22);
      ctx.stroke();

      for (let y = 96; y < h - 90; y += 165) {
        drawSparkleStar(ctx, col.x + 28, y, 16, '#FFE694', '#FF62B8');
        drawSparkleStar(ctx, col.x + col.width - 28, y + 66, 15, '#9AE8FF', '#FF62B8');
      }
      continue;
    }

    if (template.style === 'denim') {
      applyDenimTexture(ctx, col.x, 0, col.width, h);

      // Authentic double golden-ochre jeans topstitching
      ctx.save();
      ctx.strokeStyle = '#E8B24B';
      ctx.lineWidth = 3.5;
      ctx.setLineDash([14, 8]);
      ctx.strokeRect(col.x + 18, 18, col.width - 36, h - 36);
      ctx.strokeStyle = 'rgba(232, 178, 75, 0.56)';
      ctx.lineWidth = 2;
      ctx.strokeRect(col.x + 28, 28, col.width - 56, h - 56);
      ctx.restore();

      // 4 embossed copper jeans rivets
      drawCopperRivet(ctx, col.x + 34, 34, 13);
      drawCopperRivet(ctx, col.x + col.width - 34, 34, 13);
      drawCopperRivet(ctx, col.x + 34, h - 34, 13);
      drawCopperRivet(ctx, col.x + col.width - 34, h - 34, 13);
      continue;
    }

    if (template.style === 'checker') {
      const bg = isInverted ? '#1B1614' : '#FFF3DC';
      const darkSq = isInverted ? '#F2B84B' : '#1B1614';
      ctx.fillStyle = bg;
      ctx.fillRect(col.x, 0, col.width, h);
      applyPaperGrain(ctx, col.x, 0, col.width, h, isInverted ? 'dark' : 'warm', 0.6);

      // Dual-row 50s retro diner checkerboard down left & right borders
      const sq = 20;
      for (let y = 0; y < h; y += sq) {
        const even = Math.floor(y / sq) % 2 === 0;
        for (let k = 0; k < 2; k += 1) {
          ctx.fillStyle = (even ? k % 2 === 0 : k % 2 === 1) ? darkSq : bg;
          ctx.fillRect(col.x + k * sq, y, sq, sq);
          ctx.fillStyle = (even ? k % 2 === 1 : k % 2 === 0) ? darkSq : bg;
          ctx.fillRect(col.x + col.width - (k + 1) * sq, y, sq, sq);
        }
      }

      // Cherry-red + 1950s mint-turquoise diner double pinstripe
      ctx.fillStyle = '#D62828';
      ctx.fillRect(col.x + sq * 2, 0, 5, h);
      ctx.fillRect(col.x + col.width - sq * 2 - 5, 0, 5, h);
      ctx.fillStyle = '#4AC7BE';
      ctx.fillRect(col.x + sq * 2 + 5, 0, 3.5, h);
      ctx.fillRect(col.x + col.width - sq * 2 - 8.5, 0, 3.5, h);

      ctx.fillStyle = isInverted ? '#FFE3A8' : '#D62828';
      ctx.font = '800 13px "Syne", "Inter", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('★  OPEN 24 HOURS · RETRO DINER  ★', col.x + col.width / 2, 28);
      continue;
    }

    // Celestial Tarot
    if (typeof ctx.createRadialGradient === 'function') {
      const sky = ctx.createRadialGradient(
        col.x + col.width / 2,
        h * 0.44,
        40,
        col.x + col.width / 2,
        h * 0.5,
        h * 0.74,
      );
      sky.addColorStop(0, '#1D285A');
      sky.addColorStop(0.65, '#101736');
      sky.addColorStop(1, '#080C1E');
      ctx.fillStyle = sky;
    } else {
      ctx.fillStyle = '#0E142C';
    }
    ctx.fillRect(col.x, 0, col.width, h);
    applyPaperGrain(ctx, col.x, 0, col.width, h, 'dark', 0.75);

    // Ornate double engraved gold tarot frame + corner diamonds
    ctx.strokeStyle = 'rgba(243, 207, 122, 0.8)';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(col.x + 16, 16, col.width - 32, h - 32);
    ctx.strokeStyle = 'rgba(243, 207, 122, 0.38)';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(col.x + 24, 24, col.width - 48, h - 48);

    // Connected constellation lines & stars along margins
    ctx.strokeStyle = 'rgba(243, 207, 122, 0.24)';
    ctx.lineWidth = 1.2;
    for (let y = 90; y < h - 100; y += 220) {
      ctx.beginPath();
      ctx.moveTo(col.x + 26, y);
      ctx.lineTo(col.x + 38, y + 54);
      ctx.lineTo(col.x + 22, y + 104);
      ctx.stroke();
      drawSparkleStar(ctx, col.x + 26, y, 12, '#F3CF7A');
      drawCircle(ctx, col.x + 38, y + 54, 3.2, '#F3CF7A');
      drawSparkleStar(ctx, col.x + col.width - 26, y + 65, 11, '#F3CF7A');
      drawCircle(ctx, col.x + col.width - 38, y + 18, 3, '#F3CF7A');
    }
  }

  // Paint tailored physical photo mats & silhouettes underneath each slot
  for (let i = 0; i < layout.slots.length; i += 1) {
    const slot = layout.slots[i]!;
    if (template.style === 'love-letter') {
      ctx.save();
      ctx.shadowColor = 'rgba(58, 28, 22, 0.16)';
      ctx.shadowBlur = 12;
      ctx.shadowOffsetY = 5;
      ctx.fillStyle = '#FFFDF9';
      traceSlotShape(ctx, slot, template, 10);
      ctx.fill();
      ctx.strokeStyle = 'rgba(179, 33, 52, 0.32)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    } else if (template.style === 'coquette') {
      ctx.save();
      ctx.shadowColor = 'rgba(162, 54, 96, 0.18)';
      ctx.shadowBlur = 12;
      ctx.shadowOffsetY = 5;
      ctx.fillStyle = '#FFFFFF';
      traceSlotShape(ctx, slot, template, 11);
      ctx.fill();
      ctx.strokeStyle = '#E06794';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.restore();
    } else if (template.style === 'scrapbook') {
      // Polaroid mat with subtle organic tilt & deep paper shadow
      const tilt = i % 2 === 0 ? -0.018 : 0.018;
      const cx = slot.x + slot.width / 2;
      const cy = slot.y + slot.height / 2;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(tilt);
      ctx.shadowColor = 'rgba(42, 30, 18, 0.24)';
      ctx.shadowBlur = 14;
      ctx.shadowOffsetX = 3;
      ctx.shadowOffsetY = 6;
      ctx.fillStyle = '#FFFDF9';
      ctx.fillRect(-slot.width / 2 - 12, -slot.height / 2 - 10, slot.width + 24, slot.height + 28);
      ctx.restore();
    } else if (template.style === 'y2k') {
      ctx.save();
      const rim = ctx.createLinearGradient(slot.x, slot.y, slot.x + slot.width, slot.y + slot.height);
      rim.addColorStop(0, '#FFFFFF');
      rim.addColorStop(0.5, '#9AB4FF');
      rim.addColorStop(1, '#FF8BD4');
      ctx.fillStyle = rim;
      traceSlotShape(ctx, slot, template, 10);
      ctx.fill();
      ctx.strokeStyle = '#2B355C';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.restore();
    } else if (template.style === 'film') {
      ctx.fillStyle = '#26201D';
      traceSlotShape(ctx, slot, template, 4);
      ctx.fill();
    } else if (template.style === 'bakery') {
      ctx.save();
      ctx.shadowColor = 'rgba(72, 38, 16, 0.18)';
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 4;
      ctx.fillStyle = '#FFFBF2';
      traceSlotShape(ctx, slot, template, 9);
      ctx.fill();
      ctx.strokeStyle = '#9E582A';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.restore();
    } else if (template.style === 'kiss') {
      drawStampBorder(ctx, slot.x, slot.y, slot.width, slot.height, '#FFFFFF', '#FAD5DE', 13);
    } else if (template.style === 'comic') {
      ctx.fillStyle = '#141414';
      ctx.fillRect(slot.x + 9, slot.y + 9, slot.width + 6, slot.height + 6);
      ctx.fillRect(slot.x - 7, slot.y - 7, slot.width + 14, slot.height + 14);
    } else if (template.style === 'garden') {
      ctx.save();
      ctx.shadowColor = 'rgba(54, 48, 34, 0.14)';
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 4;
      ctx.fillStyle = '#FFFDF8';
      traceSlotShape(ctx, slot, template, 10);
      ctx.fill();
      ctx.strokeStyle = '#B89A58';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    } else if (template.style === 'magazine') {
      ctx.fillStyle = '#141414';
      ctx.fillRect(slot.x - 4, slot.y - 4, slot.width + 8, slot.height + 8);
    } else if (template.style === 'retro-os') {
      // Every photo wrapped inside a full beveled Win98 child window with mini blue titlebar
      const pad = 6;
      const barH = 20;
      ctx.fillStyle = '#C8CCD0';
      ctx.fillRect(slot.x - pad, slot.y - barH - 2, slot.width + pad * 2, slot.height + barH + pad + 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(slot.x - pad, slot.y - barH - 2, slot.width + pad * 2, 2);
      ctx.fillRect(slot.x - pad, slot.y - barH - 2, 2, slot.height + barH + pad + 2);
      ctx.fillStyle = '#484C50';
      ctx.fillRect(slot.x - pad, slot.y + slot.height + pad - 2, slot.width + pad * 2, 2);
      ctx.fillRect(slot.x + slot.width + pad - 2, slot.y - barH - 2, 2, slot.height + barH + pad + 2);

      const g = ctx.createLinearGradient(slot.x, slot.y - barH, slot.x + slot.width, slot.y - barH);
      g.addColorStop(0, '#0A248A');
      g.addColorStop(1, '#7A4BC4');
      ctx.fillStyle = g;
      ctx.fillRect(slot.x - 3, slot.y - barH, slot.width + 6, barH - 2);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 10px "Silkscreen", "IBM Plex Mono", monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(`IMG_0${slot.sourceIndex + 1}.BMP`, slot.x + 4, slot.y - barH / 2 - 1);
      drawRetroWindowBtn(ctx, slot.x + slot.width - 14, slot.y - barH + 2, 14, 'x');
    } else if (template.style === 'receipt') {
      ctx.fillStyle = '#1B1B1F';
      traceSlotShape(ctx, slot, template, 5);
      ctx.fill();
    } else if (template.style === 'disco') {
      ctx.save();
      const rim = ctx.createLinearGradient(slot.x, slot.y, slot.x + slot.width, slot.y + slot.height);
      rim.addColorStop(0, '#FFE694');
      rim.addColorStop(0.5, '#FF62B8');
      rim.addColorStop(1, '#9AE8FF');
      ctx.shadowColor = 'rgba(255, 98, 184, 0.35)';
      ctx.shadowBlur = 14;
      ctx.strokeStyle = rim;
      ctx.lineWidth = 5;
      traceSlotShape(ctx, slot, template, 5);
      ctx.stroke();
      ctx.restore();
    } else if (template.style === 'denim') {
      ctx.fillStyle = '#FAF4E8';
      ctx.fillRect(slot.x - 9, slot.y - 9, slot.width + 18, slot.height + 18);
      ctx.save();
      ctx.strokeStyle = '#C88E38';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([6, 4]);
      ctx.strokeRect(slot.x - 5, slot.y - 5, slot.width + 10, slot.height + 10);
      ctx.restore();
    } else if (template.style === 'checker') {
      ctx.fillStyle = '#FFFFFF';
      traceSlotShape(ctx, slot, template, 9);
      ctx.fill();
      ctx.strokeStyle = '#D62828';
      ctx.lineWidth = 3.5;
      ctx.stroke();
    } else if (template.style === 'tarot') {
      ctx.strokeStyle = '#F3CF7A';
      ctx.lineWidth = 3.5;
      traceSlotShape(ctx, slot, template, 7);
      ctx.stroke();
    }
  }

  ctx.restore();
}

function drawBandTypography(
  ctx: CanvasRenderingContext2D,
  band: TitleBand,
  template: TemplateSpec,
  cleanTitle: string,
  dateText: string | null,
): void {
  const cx = band.x + band.width / 2;
  const cy = band.y + band.height / 2;
  const maxTextW = band.width - 110;

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (template.style === 'love-letter') {
    const pw = Math.min(band.width - 96, 456);
    const ph = 122;
    ctx.fillStyle = '#FFFDF9';
    traceRoundedRect(ctx, cx - pw / 2, cy - ph / 2, pw, ph, 14);
    ctx.fill();
    ctx.strokeStyle = '#C92A3E';
    ctx.lineWidth = 2;
    ctx.stroke();

    if (cleanTitle) {
      const base = band.width > 700 ? 84 : 68;
      fitFontSize(
        ctx,
        cleanTitle,
        base,
        24,
        (s) => `${s}px "Great Vibes", "Playfair Display", Georgia, serif`,
        pw - 86,
      );
      ctx.fillStyle = '#8F192A';
      ctx.fillText(cleanTitle, cx, dateText ? cy - 12 : cy);
    }
    if (dateText) {
      ctx.fillStyle = '#2D5DA1';
      ctx.font = '700 17px "IBM Plex Mono", monospace';
      ctx.fillText(`SENT WITH LOVE  ·  ${dateText}`, cx, cleanTitle ? cy + 36 : cy);
    }

    // Embossed crimson wax seal stamping the right corner of the letter plaque
    drawWaxSeal(ctx, cx + pw / 2 - 14, cy + ph / 2 - 14, 24, '#B32134');
    ctx.restore();
    return;
  }

  if (template.style === 'coquette') {
    const pw = Math.min(band.width - 92, 460);
    const ph = 118;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
    traceRoundedRect(ctx, cx - pw / 2, cy - ph / 2, pw, ph, 58);
    ctx.fill();
    ctx.strokeStyle = '#E06794';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    if (cleanTitle) {
      fitFontSize(
        ctx,
        cleanTitle,
        74,
        24,
        (s) => `${s}px "Great Vibes", "Playfair Display", Georgia, serif`,
        pw - 110,
      );
      const measured = ctx.measureText(cleanTitle).width;
      const titleY = dateText ? cy - 12 : cy;
      ctx.fillStyle = '#A82356';
      ctx.fillText(cleanTitle, cx, titleY);

      const bowOffset = Math.min(pw / 2 - 30, Math.max(82, measured / 2 + 34));
      drawDetailedSatinBow(ctx, cx - bowOffset, titleY, 16, '#F798BC', '#B33564');
      drawDetailedSatinBow(ctx, cx + bowOffset, titleY, 16, '#F798BC', '#B33564');
    }
    if (dateText) {
      ctx.fillStyle = '#B84B70';
      ctx.font = '700 17px "IBM Plex Mono", monospace';
      ctx.fillText(`♡  ${dateText}  ♡`, cx, cleanTitle ? cy + 36 : cy);
    }
    ctx.restore();
    return;
  }

  if (template.style === 'scrapbook') {
    if (cleanTitle) {
      const strokeW = Math.min(band.width - 110, 390);
      ctx.fillStyle = 'rgba(255, 212, 92, 0.62)';
      traceRoundedRect(ctx, cx - strokeW / 2, cy - 22, strokeW, 28, 12);
      ctx.fill();

      fitFontSize(ctx, cleanTitle, 64, 26, (s) => `700 ${s}px "Caveat", cursive`, maxTextW);
      ctx.fillStyle = '#2B211A';
      ctx.fillText(cleanTitle, cx, dateText ? cy - 14 : cy);
    }
    if (dateText) {
      ctx.fillStyle = '#C95438';
      ctx.font = '700 22px "Caveat", cursive';
      ctx.fillText(`★ diary note · ${dateText} ★`, cx, cleanTitle ? cy + 38 : cy);
    }
    ctx.restore();
    return;
  }

  if (template.style === 'y2k') {
    const pw = Math.min(band.width - 88, 468);
    const ph = 114;
    const pillGrad = ctx.createLinearGradient(cx - pw / 2, cy - ph / 2, cx + pw / 2, cy + ph / 2);
    pillGrad.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
    pillGrad.addColorStop(0.5, 'rgba(220, 232, 255, 0.9)');
    pillGrad.addColorStop(1, 'rgba(255, 214, 240, 0.92)');
    ctx.fillStyle = pillGrad;
    traceRoundedRect(ctx, cx - pw / 2, cy - ph / 2, pw, ph, 56);
    ctx.fill();
    ctx.strokeStyle = '#2B355C';
    ctx.lineWidth = 3;
    ctx.stroke();

    drawSparkleStar(ctx, cx - pw / 2 + 28, cy, 15, '#FF62BC', '#2B355C');
    drawSparkleStar(ctx, cx + pw / 2 - 28, cy, 15, '#688BFF', '#2B355C');

    if (cleanTitle) {
      const upper = cleanTitle.toUpperCase();
      fitFontSize(ctx, upper, 38, 20, (s) => `800 ${s}px "Syne", "Inter", sans-serif`, pw - 96);
      ctx.fillStyle = '#1E2547';
      ctx.fillText(upper, cx, dateText ? cy - 14 : cy);
    }
    if (dateText) {
      ctx.fillStyle = '#536294';
      ctx.font = '700 17px "IBM Plex Mono", monospace';
      ctx.fillText(`Y2K CHROME // ${dateText}`, cx, cleanTitle ? cy + 28 : cy);
    }
    ctx.restore();
    return;
  }

  if (template.style === 'film') {
    const heading = cleanTitle ? cleanTitle.toUpperCase() : 'KODAK 400TX';
    fitFontSize(
      ctx,
      heading,
      46,
      22,
      (s) => `700 ${s}px "Playfair Display", Georgia, serif`,
      maxTextW,
    );
    ctx.fillStyle = '#F2A93B';
    ctx.fillText(heading, cx, dateText ? cy - 22 : cy - 8);

    const barW = 140;
    drawBarcode(ctx, cx - barW / 2, cy + 6, barW, 22, 'rgba(242, 169, 59, 0.72)');
    if (dateText) {
      ctx.fillStyle = '#D1C0AF';
      ctx.font = '600 17px "IBM Plex Mono", monospace';
      ctx.fillText(`EXP 36  //  ISO 400  //  ${dateText}`, cx, cy + 48);
    }
    ctx.restore();
    return;
  }

  if (template.style === 'bakery') {
    const pw = Math.min(band.width - 96, 450);
    const ph = 118;
    ctx.fillStyle = '#FFFDF7';
    traceTicketNotchRect(ctx, cx - pw / 2, cy - ph / 2, pw, ph, 14);
    ctx.fill();
    ctx.strokeStyle = '#7A421E';
    ctx.lineWidth = 2.8;
    ctx.stroke();

    if (cleanTitle) {
      fitFontSize(
        ctx,
        cleanTitle,
        66,
        24,
        (s) => `${s}px "Great Vibes", "Playfair Display", Georgia, serif`,
        pw - 96,
      );
      ctx.fillStyle = '#54270D';
      ctx.fillText(cleanTitle, cx, dateText ? cy - 12 : cy);
    }
    if (dateText) {
      ctx.fillStyle = '#8F4E24';
      ctx.font = '700 17px "IBM Plex Mono", monospace';
      ctx.fillText(`FRESHLY SHOT  ·  ${dateText}`, cx, cleanTitle ? cy + 34 : cy);
    }
    drawCircularInkStamp(ctx, cx + pw / 2 - 22, cy - ph / 2 + 12, 30, 'FRESH', '4R', '#B54A28', 0.22);
    ctx.restore();
    return;
  }

  if (template.style === 'kiss') {
    const pw = Math.min(band.width - 96, 446);
    const ph = 114;
    ctx.fillStyle = '#C91D3A';
    traceRoundedRect(ctx, cx - pw / 2, cy - ph / 2, pw, ph, 22);
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 3.5;
    ctx.stroke();

    if (cleanTitle) {
      fitFontSize(
        ctx,
        cleanTitle,
        68,
        24,
        (s) => `${s}px "Great Vibes", "Playfair Display", Georgia, serif`,
        pw - 76,
      );
      ctx.fillStyle = '#FFF7F8';
      ctx.fillText(cleanTitle, cx, dateText ? cy - 12 : cy);
    }
    if (dateText) {
      ctx.fillStyle = '#FFD0DA';
      ctx.font = '700 17px "IBM Plex Mono", monospace';
      ctx.fillText(`XOXO  ♥  ${dateText}  ♥  XOXO`, cx, cleanTitle ? cy + 34 : cy);
    }
    ctx.restore();
    return;
  }

  if (template.style === 'comic') {
    const pw = Math.min(band.width - 96, 456);
    const ph = 112;
    ctx.translate(cx, cy);
    ctx.rotate(-0.024);
    ctx.fillStyle = '#141414';
    ctx.fillRect(-pw / 2 + 8, -ph / 2 + 8, pw, ph);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(-pw / 2, -ph / 2, pw, ph);
    ctx.strokeStyle = '#141414';
    ctx.lineWidth = 5;
    ctx.strokeRect(-pw / 2, -ph / 2, pw, ph);

    const heading = (cleanTitle || 'BILIK!').toUpperCase();
    fitFontSize(ctx, heading, 42, 20, (s) => `800 ${s}px "Syne", "Inter", sans-serif`, pw - 36);
    ctx.fillStyle = '#E52521';
    ctx.fillText(heading, 3, dateText ? -10 : 3);
    ctx.fillStyle = '#141414';
    ctx.fillText(heading, 0, dateText ? -13 : 0);

    if (dateText) {
      ctx.fillStyle = '#141414';
      ctx.font = '700 17px "IBM Plex Mono", monospace';
      ctx.fillText(`ZINE VOL.01  ·  ${dateText}`, 0, 32);
    }
    ctx.restore();
    return;
  }

  if (template.style === 'garden') {
    const pw = Math.min(band.width - 96, 444);
    const ph = 116;
    ctx.fillStyle = '#FFFDF8';
    traceRoundedRect(ctx, cx - pw / 2, cy - ph / 2, pw, ph, 16);
    ctx.fill();
    ctx.strokeStyle = '#B89A58';
    ctx.lineWidth = 2;
    ctx.stroke();

    if (cleanTitle) {
      fitFontSize(
        ctx,
        cleanTitle,
        54,
        24,
        (s) => `italic 700 ${s}px "Playfair Display", Georgia, serif`,
        pw - 76,
      );
      ctx.fillStyle = '#364F33';
      ctx.fillText(cleanTitle, cx, dateText ? cy - 12 : cy);
    }
    if (dateText) {
      ctx.fillStyle = '#7A6840';
      ctx.font = '600 17px "IBM Plex Mono", monospace';
      ctx.fillText(`BOTANICAL ARCHIVE  ·  ${dateText}`, cx, cleanTitle ? cy + 34 : cy);
    }
    drawPressedFlower(ctx, cx - pw / 2 + 16, cy - ph / 2 + 12, 16, '#FFFFFF', '#F2C14E', 6);
    drawPressedFlower(ctx, cx + pw / 2 - 16, cy + ph / 2 - 12, 15, '#FAD2DE', '#F2C14E', 5);
    ctx.restore();
    return;
  }

  if (template.style === 'magazine') {
    const ruleW = Math.min(band.width - 80, 480);
    ctx.fillStyle = '#C81D25';
    ctx.fillRect(cx - ruleW / 2, cy - 62, ruleW, 5);

    const heading = (cleanTitle || 'BILIK').toUpperCase();
    fitFontSize(
      ctx,
      heading,
      54,
      24,
      (s) => `700 ${s}px "Playfair Display", Georgia, serif`,
      ruleW - 12,
    );
    ctx.fillStyle = '#141414';
    ctx.fillText(heading, cx, cy - 14);

    drawBarcode(ctx, cx - ruleW / 2 + 6, cy + 20, 134, 30, '#141414', '9 772026 040015');
    ctx.fillStyle = '#C81D25';
    ctx.font = '700 17px "IBM Plex Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`ISSUE 01 · ${dateText ?? '4R'}`, cx + ruleW / 2 - 4, cy + 36);
    ctx.restore();
    return;
  }

  if (template.style === 'retro-os') {
    const pw = Math.min(band.width - 88, 456);
    const ph = 108;
    ctx.fillStyle = '#E6E8EB';
    ctx.fillRect(cx - pw / 2, cy - ph / 2, pw, ph);
    ctx.fillStyle = '#484C50';
    ctx.fillRect(cx - pw / 2, cy - ph / 2, pw, 3);
    ctx.fillRect(cx - pw / 2, cy - ph / 2, 3, ph);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(cx - pw / 2, cy + ph / 2 - 3, pw, 3);
    ctx.fillRect(cx + pw / 2 - 3, cy - ph / 2, 3, ph);

    const heading = cleanTitle || 'BILIK_98.BMP';
    fitFontSize(
      ctx,
      heading.toUpperCase(),
      28,
      16,
      (s) => `700 ${s}px "Silkscreen", "IBM Plex Mono", monospace`,
      pw - 44,
    );
    ctx.fillStyle = '#0A248A';
    ctx.fillText(heading.toUpperCase(), cx, dateText ? cy - 14 : cy);

    if (dateText) {
      ctx.fillStyle = '#2E3236';
      ctx.font = '700 15px "Silkscreen", "IBM Plex Mono", monospace';
      ctx.fillText(`SAVED OK [${dateText}]`, cx, cy + 28);
    }
    drawPixelCursor(ctx, cx + pw / 2 - 28, cy + ph / 2 - 24, 3.2);
    ctx.restore();
    return;
  }

  if (template.style === 'receipt') {
    const ruleW = Math.min(band.width - 80, 480);
    ctx.strokeStyle = '#1B1B1F';
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.moveTo(cx - ruleW / 2, cy - 66);
    ctx.lineTo(cx + ruleW / 2, cy - 66);
    ctx.stroke();
    ctx.setLineDash([]);

    const heading = cleanTitle ? `*** ${cleanTitle.toUpperCase()} ***` : '*** BILIK EXPRESS ***';
    fitFontSize(ctx, heading, 26, 15, (s) => `700 ${s}px "IBM Plex Mono", monospace`, ruleW);
    ctx.fillStyle = '#1B1B1F';
    ctx.fillText(heading, cx, cy - 42);

    const barW = Math.min(band.width - 144, 316);
    drawBarcode(ctx, cx - barW / 2 - 14, cy - 20, barW, 42, '#1B1B1F');

    ctx.fillStyle = '#3F3F46';
    ctx.font = '700 16px "IBM Plex Mono", monospace';
    ctx.fillText(`SEAT 4R · VALID ${dateText ?? 'ANYTIME'}`, cx, cy + 44);

    drawCircularInkStamp(ctx, cx + ruleW / 2 - 34, cy + 6, 36, 'ADMIT', 'TWO', '#C92A2A', -0.24);
    ctx.restore();
    return;
  }

  if (template.style === 'disco') {
    const pw = Math.min(band.width - 96, 444);
    const ph = 114;
    ctx.save();
    ctx.fillStyle = 'rgba(20, 10, 44, 0.78)';
    traceRoundedRect(ctx, cx - pw / 2, cy - ph / 2, pw, ph, 56);
    ctx.fill();
    ctx.shadowColor = '#FF62B8';
    ctx.shadowBlur = 16;
    ctx.strokeStyle = '#FF74C6';
    ctx.lineWidth = 3;
    ctx.stroke();

    const heading = (cleanTitle || 'NIGHT OUT').toUpperCase();
    fitFontSize(ctx, heading, 40, 20, (s) => `800 ${s}px "Syne", "Inter", sans-serif`, pw - 68);
    ctx.fillStyle = '#FFE694';
    ctx.fillText(heading, cx, dateText ? cy - 14 : cy);
    ctx.restore();

    ctx.fillStyle = '#FF9EE2';
    ctx.font = '700 17px "IBM Plex Mono", monospace';
    ctx.fillText(`✦  DISCO FEVER  ·  ${dateText ?? '4R'}  ✦`, cx, cy + 30);
    ctx.restore();
    return;
  }

  if (template.style === 'denim') {
    const pw = Math.min(band.width - 104, 434);
    const ph = 116;
    ctx.fillStyle = '#8F5630';
    traceRoundedRect(ctx, cx - pw / 2, cy - ph / 2, pw, ph, 10);
    ctx.fill();
    ctx.save();
    ctx.strokeStyle = '#E8B24B';
    ctx.lineWidth = 2.2;
    ctx.setLineDash([8, 6]);
    traceRoundedRect(ctx, cx - pw / 2 + 8, cy - ph / 2 + 8, pw - 16, ph - 16, 6);
    ctx.stroke();
    ctx.restore();

    if (cleanTitle) {
      const upper = cleanTitle.toUpperCase();
      fitFontSize(ctx, upper, 40, 20, (s) => `700 ${s}px "Playfair Display", Georgia, serif`, pw - 42);
      ctx.fillStyle = '#FAF3E6';
      ctx.fillText(upper, cx, dateText ? cy - 12 : cy);
    }
    if (dateText) {
      ctx.fillStyle = '#F5D594';
      ctx.font = '600 17px "IBM Plex Mono", monospace';
      ctx.fillText(`QUALITY DENIM · ${dateText}`, cx, cleanTitle ? cy + 28 : cy);
    }
    ctx.restore();
    return;
  }

  if (template.style === 'checker') {
    const pw = Math.min(band.width - 104, 430);
    const ph = 114;
    ctx.fillStyle = '#D62828';
    traceRoundedRect(ctx, cx - pw / 2, cy - ph / 2, pw, ph, 56);
    ctx.fill();
    ctx.strokeStyle = '#FFF5E1';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Retro marquee bulb dots around the neon diner badge
    for (let bx = cx - pw / 2 + 34; bx <= cx + pw / 2 - 34; bx += 38) {
      drawCircle(ctx, bx, cy - ph / 2 + 9, 3, '#FFE38E');
      drawCircle(ctx, bx, cy + ph / 2 - 9, 3, '#FFE38E');
    }

    if (cleanTitle) {
      fitFontSize(
        ctx,
        cleanTitle,
        44,
        22,
        (s) => `italic 700 ${s}px "Playfair Display", Georgia, serif`,
        pw - 64,
      );
      ctx.fillStyle = '#FFF5E1';
      ctx.fillText(cleanTitle, cx, dateText ? cy - 12 : cy);
    }
    if (dateText) {
      ctx.fillStyle = '#FFE3A8';
      ctx.font = '700 17px "IBM Plex Mono", monospace';
      ctx.fillText(`★  ${dateText}  ★`, cx, cleanTitle ? cy + 28 : cy);
    }
    ctx.restore();
    return;
  }

  // Celestial Tarot: sunburst engraving + dynamic crescent moons clearing long titles cleanly
  let moonOffset = 120;
  if (cleanTitle) {
    const upper = cleanTitle.toUpperCase();
    fitFontSize(
      ctx,
      upper,
      40,
      20,
      (s) => `italic 700 ${s}px "Playfair Display", Georgia, serif`,
      maxTextW - 76,
    );
    const measured = ctx.measureText(upper).width;
    moonOffset = Math.min(band.width / 2 - 44, Math.max(108, measured / 2 + 34));
    ctx.fillStyle = '#F3CF7A';
    ctx.fillText(upper, cx, dateText ? cy - 14 : cy);
  }
  const moonY = dateText ? cy - 14 : cy;
  drawCrescentMoon(ctx, cx - moonOffset, moonY, 14, '#F3CF7A', '#0E142C', false);
  drawCrescentMoon(ctx, cx + moonOffset, moonY, 14, '#F3CF7A', '#0E142C', true);
  if (dateText) {
    ctx.fillStyle = '#C6D0EA';
    ctx.font = '600 17px "IBM Plex Mono", monospace';
    ctx.fillText(`✦  ${dateText}  ✦`, cx, cleanTitle ? cy + 34 : cy);
  }

  ctx.restore();
}

export function drawTemplateOverlay(
  ctx: CanvasRenderingContext2D,
  layout: LayoutSpec,
  template: TemplateSpec,
  title: string,
  dateText: string | null,
  showCutGuide = true,
): void {
  const cleanTitle = title.trim();
  const cols = getColumnRanges(layout);

  ctx.save();

  // Foreground charms & tactile details overlapping photo corners (center face zone stays 100% clear)
  if (template.style === 'love-letter') {
    for (const col of cols) {
      drawMiniPostageStamp(ctx, col.x + col.width - 88, 52, 62, 72, '#C92A3E', 0.1);
      drawCircularInkStamp(ctx, col.x + 62, 66, 28, 'PAR', 'AVION', '#2D5DA1', -0.22);
    }
    layout.slots.forEach((slot, idx) => {
      if (idx % 2 === 1) {
        drawHeart(ctx, slot.x + 14, slot.y + slot.height - 10, 16, '#C92A3E', '#FFFDF9', -0.22);
        drawHeart(ctx, slot.x + 36, slot.y + slot.height - 4, 9, '#2D5DA1', '#FFFDF9', 0.18);
      } else {
        drawWaxSeal(ctx, slot.x + slot.width - 12, slot.y + slot.height - 8, 20, '#B32134');
      }
    });
  }

  if (template.style === 'coquette') {
    layout.slots.forEach((slot, idx) => {
      // Dainty pearls along the arched top rim
      drawCircle(ctx, slot.x + slot.width * 0.5, slot.y - 6, 4.5, '#FFFFFF');
      drawCircle(ctx, slot.x + slot.width * 0.42, slot.y - 5, 3.5, '#FFFFFF');
      drawCircle(ctx, slot.x + slot.width * 0.58, slot.y - 5, 3.5, '#FFFFFF');
      if (idx % 2 === 0) {
        drawDetailedSatinBow(ctx, slot.x + slot.width - 14, slot.y + 18, 28, '#F798BC', '#B33564', 0.16);
        drawCherryCluster(ctx, slot.x + 16, slot.y + slot.height - 12, 0.96, -0.18);
      } else {
        drawDetailedSatinBow(ctx, slot.x + 16, slot.y + 18, 26, '#F9B2CD', '#B33564', -0.16);
        drawHeart(ctx, slot.x + slot.width - 14, slot.y + slot.height - 12, 15, '#E04D82', '#FFFFFF', 0.16);
      }
    });
  }

  if (template.style === 'scrapbook') {
    const tapes: readonly [string, string, 'stripe' | 'dots'][] = [
      ['#E46648', 'rgba(255, 248, 240, 0.65)', 'stripe'],
      ['#6E9B77', 'rgba(255, 255, 255, 0.6)', 'dots'],
      ['#E8B949', 'rgba(255, 255, 255, 0.6)', 'stripe'],
      ['#749AC4', 'rgba(255, 255, 255, 0.6)', 'dots'],
    ];
    const badges: readonly [string, string, string][] = [
      ['CUTE!', '#E46648', '#FFFDF8'],
      ['BESTIE', '#5B8A65', '#FFFDF8'],
      ['XOXO', '#D95380', '#FFFDF8'],
      ['YAY ★', '#3D6FA3', '#FFFDF8'],
    ];
    layout.slots.forEach((slot, idx) => {
      const [fill, pat, motif] = tapes[idx % tapes.length]!;
      const leftCorner = idx % 2 === 0;
      const tx = leftCorner ? slot.x + 18 : slot.x + slot.width - 18;
      drawWashiTape(ctx, tx, slot.y + 6, 114, 28, leftCorner ? -0.36 : 0.36, fill, pat, motif);
      if (idx % 2 === 1) {
        drawPaperclip(ctx, slot.x + 30, slot.y + 10, -0.2);
      }
      // Playful die-cut marker sticker pill tucked cleanly onto bottom corner (never colliding with next slot)
      const [word, pillBg, pillFg] = badges[idx % badges.length]!;
      const bx = leftCorner ? slot.x + slot.width - 42 : slot.x + 42;
      const by = slot.y + slot.height - 10;
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(leftCorner ? -0.14 : 0.14);
      ctx.fillStyle = pillBg;
      traceRoundedRect(ctx, -40, -14, 80, 28, 14);
      ctx.fill();
      ctx.strokeStyle = '#FFFDF8';
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.fillStyle = pillFg;
      ctx.font = '700 20px "Caveat", cursive';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(word, 0, 1);
      ctx.restore();
    });
  }

  if (template.style === 'y2k') {
    layout.slots.forEach((slot, idx) => {
      const rightSide = idx % 2 === 0;
      const sx = rightSide ? slot.x + slot.width - 6 : slot.x + 6;
      if (idx % 2 === 0) {
        drawChromeButterfly(ctx, sx, slot.y + 16, 1.15, rightSide ? 0.18 : -0.18);
      } else {
        drawSparkleStar(ctx, sx, slot.y + 12, 28, '#FFFFFF', '#2B355C');
        drawSparkleStar(ctx, sx + 26, slot.y + 30, 14, '#FF68C2', '#2B355C');
      }
    });
  }

  if (template.style === 'film') {
    ctx.fillStyle = '#F2A93B';
    ctx.font = '600 19px "IBM Plex Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    layout.slots.forEach((slot) => {
      const code = `▶ ${String(slot.sourceIndex + 1).padStart(2, '0')}A`;
      ctx.fillText(code, slot.x + 2, slot.y - 5);
    });
    for (const col of cols) {
      drawFilmHalationOverlay(ctx, col.x, 0, col.width, layout.canvasHeight);
    }
  }

  if (template.style === 'bakery') {
    layout.slots.forEach((slot, idx) => {
      if (idx % 2 === 0) {
        drawPastryIcon(ctx, slot.x + slot.width - 14, slot.y + 14, 1.12, 0.18);
      } else {
        drawHeart(ctx, slot.x + 16, slot.y + 16, 14, '#C85A32', '#FFFDF7', -0.18);
        drawSparkleStar(ctx, slot.x + slot.width - 14, slot.y + slot.height - 12, 13, '#F2C14E', '#7A421E');
      }
    });
  }

  if (template.style === 'kiss') {
    layout.slots.forEach((slot, idx) => {
      if (idx % 2 === 0) {
        drawLipstickKiss(ctx, slot.x + slot.width - 16, slot.y + 18, 1.12, 0.24, '#C91D3A');
        drawHeart(ctx, slot.x + 14, slot.y + slot.height - 12, 13, '#E83A65', '#FFFFFF', -0.16);
      } else {
        drawCherryCluster(ctx, slot.x + 18, slot.y + 18, 1.12, -0.16);
        drawLipstickKiss(ctx, slot.x + slot.width - 18, slot.y + slot.height - 12, 0.88, -0.2, '#D9264B');
      }
    });
  }

  if (template.style === 'comic') {
    const words = ['SNAP!', 'CUTE!', 'BOOM!', 'WOW!'];
    for (let c = 0; c < cols.length; c += 1) {
      const col = cols[c]!;
      drawComicBurst(ctx, col.x + col.width - 74, 82, 56, 32, words[c % words.length]!, '#E52521', '#FFFDF5', -0.14);
      drawComicBurst(ctx, col.x + 76, layout.canvasHeight - 76, 52, 30, words[(c + 2) % words.length]!, '#2563EB', '#FFFDF5', 0.12);
    }
    layout.slots.forEach((slot, idx) => {
      if (idx % 2 === 1) {
        drawSparkleStar(ctx, slot.x + slot.width - 10, slot.y + 12, 20, '#FFE44D', '#141414');
      }
    });
  }

  if (template.style === 'garden') {
    layout.slots.forEach((slot, idx) => {
      const rightSide = idx % 2 === 0;
      const fx = rightSide ? slot.x + slot.width - 8 : slot.x + 8;
      const fy = idx % 2 === 0 ? slot.y + 14 : slot.y + slot.height - 12;
      drawPressedFlower(
        ctx,
        fx,
        fy,
        28,
        idx % 2 === 0 ? '#FFFFFF' : '#FBD6E3',
        '#F2C14E',
        idx % 2 === 0 ? 6 : 5,
        idx * 0.4,
      );
      drawPressedFlower(
        ctx,
        fx + (rightSide ? -26 : 26),
        fy + 16,
        16,
        '#D9CCF2',
        '#F2C14E',
        5,
        0.2,
      );
    });
  }

  if (template.style === 'magazine') {
    for (const col of cols) {
      drawScallopBadge(ctx, col.x + col.width - 56, 86, 38, '#C81D25', '#FFFDF8', 'SPECIAL', 'EDITION', 0.14);
    }
    layout.slots.forEach((slot) => {
      ctx.save();
      ctx.fillStyle = '#C81D25';
      ctx.fillRect(slot.x + 6, slot.y + 6, 34, 22);
      ctx.fillStyle = '#FFFDF8';
      ctx.font = '700 12px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`0${slot.sourceIndex + 1}`, slot.x + 23, slot.y + 17);
      ctx.restore();
    });
  }

  if (template.style === 'retro-os') {
    layout.slots.forEach((slot, idx) => {
      const rightSide = idx % 2 === 0;
      drawPixelIcon(
        ctx,
        rightSide ? slot.x + slot.width - 34 : slot.x + 8,
        slot.y + slot.height - 28,
        4.2,
        idx % 2 === 0 ? 'heart' : 'star',
        idx % 2 === 0 ? '#FF4F9A' : '#FFD43B',
      );
    });
  }

  if (template.style === 'receipt') {
    layout.slots.forEach((slot, idx) => {
      if (idx % 2 === 0) {
        drawSparkleStar(ctx, slot.x + slot.width - 12, slot.y + 14, 15, '#C92A2A', '#FAF5E8');
      }
    });
  }

  if (template.style === 'disco') {
    for (const col of cols) {
      drawDiscoBall(ctx, col.x + col.width - 58, 68, 42);
    }
    layout.slots.forEach((slot, idx) => {
      drawSparkleStar(
        ctx,
        idx % 2 === 0 ? slot.x + 12 : slot.x + slot.width - 12,
        slot.y + 14,
        24,
        '#FFFFFF',
        '#FF62B8',
      );
      drawSparkleStar(
        ctx,
        idx % 2 === 0 ? slot.x + slot.width - 14 : slot.x + 14,
        slot.y + slot.height - 14,
        15,
        '#FFE694',
        '#2A124C',
      );
    });
  }

  if (template.style === 'denim') {
    const kinds: readonly ('heart' | 'star' | 'bolt')[] = ['heart', 'star', 'bolt'];
    layout.slots.forEach((slot, idx) => {
      const rightSide = idx % 2 === 0;
      ctx.save();
      ctx.translate(rightSide ? slot.x + slot.width - 12 : slot.x + 12, slot.y + 14);
      ctx.scale(1.32, 1.32);
      drawEmbroideredPatch(ctx, 0, 0, kinds[idx % kinds.length]!, rightSide ? 0.16 : -0.16);
      ctx.restore();
    });
  }

  if (template.style === 'checker') {
    layout.slots.forEach((slot, idx) => {
      if (idx % 2 === 0) {
        drawCherryCluster(ctx, slot.x + slot.width - 16, slot.y + 16, 1.1, 0.14);
      } else {
        drawSparkleStar(ctx, slot.x + 16, slot.y + 16, 24, '#FFE38E', '#D62828');
      }
    });
  }

  if (template.style === 'tarot') {
    ctx.strokeStyle = 'rgba(243, 207, 122, 0.92)';
    ctx.lineWidth = 2.4;
    for (const slot of layout.slots) {
      traceSlotShape(ctx, slot, template, 0);
      ctx.stroke();
      drawSparkleStar(ctx, slot.x + slot.width / 2, slot.y - 6, 13, '#F3CF7A');
    }
    for (const col of cols) {
      drawLunarPhasesRow(ctx, col.x + col.width / 2, 34, 9, '#F3CF7A', '#0E142C');
      drawCelestialSunburst(ctx, col.x + 36, 40, 22, '#F3CF7A');
      drawCelestialSunburst(ctx, col.x + col.width - 36, 40, 22, '#F3CF7A');
    }
  }

  for (const band of layout.titleBands) {
    drawBandTypography(ctx, band, template, cleanTitle, dateText);
  }

  // Subtle dashed center cut guide on same-background double strips so 4R prints split cleanly.
  const sameBgDouble =
    layout.isDoubleStrip && template.style !== 'comic' && template.style !== 'checker';
  if (showCutGuide && sameBgDouble) {
    const midX = layout.canvasWidth / 2;
    const isDarkBg =
      template.style === 'film' ||
      template.style === 'disco' ||
      template.style === 'denim' ||
      template.style === 'tarot';
    ctx.strokeStyle = isDarkBg ? 'rgba(255, 255, 255, 0.24)' : '#B8B1A6';
    ctx.lineWidth = 2;
    ctx.setLineDash([12, 12]);
    ctx.beginPath();
    ctx.moveTo(midX, 0);
    ctx.lineTo(midX, layout.canvasHeight);
    ctx.stroke();
  }

  ctx.restore();
}
