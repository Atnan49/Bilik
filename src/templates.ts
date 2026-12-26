import type { LayoutSpec, SlotRect, TemplateId, TemplateSpec, TitleBand } from './types';

export const TEMPLATES: readonly TemplateSpec[] = [
  {
    id: 'box-polka',
    name: 'Polka Klasik',
    subtitle: 'Polka bold biru & coklat',
    swatchPrimary: '#A8CEE8',
    swatchSecondary: '#4A2E23',
    style: 'polka',
  },
  {
    id: 'receipt-thermal',
    name: 'Struk Kasir',
    subtitle: 'Kertas struk & barcode',
    swatchPrimary: '#FAF8F2',
    swatchSecondary: '#18181B',
    style: 'receipt',
  },
  {
    id: 'y2k-aura',
    name: 'Aura Y2K Holo',
    subtitle: 'Gradasi aura & bintang krom',
    swatchPrimary: '#FF9AD5',
    swatchSecondary: '#7B96FF',
    style: 'y2k',
  },
  {
    id: 'film-35mm',
    name: 'Film 35mm',
    subtitle: 'Sprocket & bias cahaya analog',
    swatchPrimary: '#141211',
    swatchSecondary: '#F2A93B',
    style: 'film',
  },
  {
    id: 'vhs-camcorder',
    name: 'VHS Camcorder',
    subtitle: 'Viewfinder REC & timecode 90an',
    swatchPrimary: '#101418',
    swatchSecondary: '#FF3B30',
    style: 'vhs',
  },
  {
    id: 'retro-os',
    name: 'OS Retro 98',
    subtitle: 'Jendela komputer klasik 3D',
    swatchPrimary: '#C8CCD0',
    swatchSecondary: '#0A248A',
    style: 'retro-os',
  },
  {
    id: 'comic-pop',
    name: 'Komik Pop-Art',
    subtitle: 'Kuning halftone & panel tinta',
    swatchPrimary: '#FFD83D',
    swatchSecondary: '#E52521',
    style: 'comic',
  },
  {
    id: 'magazine-cover',
    name: 'Majalah Editorial',
    subtitle: 'Sampul mode, tajuk & barcode',
    swatchPrimary: '#F7F3EB',
    swatchSecondary: '#C81D25',
    style: 'magazine',
  },
  {
    id: 'coquette-lace',
    name: 'Pita Coquette',
    subtitle: 'Lengkung renda & pita satin',
    swatchPrimary: '#FDECF2',
    swatchSecondary: '#D85A84',
    style: 'coquette',
  },
  {
    id: 'scrapbook-tape',
    name: 'Scrapbook Selotip',
    subtitle: 'Kertas kotak & washi tape',
    swatchPrimary: '#F4EBD9',
    swatchSecondary: '#E06D53',
    style: 'scrapbook',
  },
  {
    id: 'gingham-matcha',
    name: 'Gingham Matcha',
    subtitle: 'Kotak piknik matcha & krem',
    swatchPrimary: '#D5E8C3',
    swatchSecondary: '#3B5E38',
    style: 'gingham',
  },
  {
    id: 'arcade-neon',
    name: 'Arcade Neon 80s',
    subtitle: 'Neon sian & magenta synthwave',
    swatchPrimary: '#130A2A',
    swatchSecondary: '#00F0FF',
    style: 'arcade',
  },
  {
    id: 'denim-rivets',
    name: 'Denim & Paku',
    subtitle: 'Twill indigo, jahitan & kulit',
    swatchPrimary: '#223857',
    swatchSecondary: '#E8B24B',
    style: 'denim',
  },
  {
    id: 'diner-checker',
    name: 'Catur Pop Diner',
    subtitle: 'Papan catur 50an & garis merah',
    swatchPrimary: '#FFF5E1',
    swatchSecondary: '#D62828',
    style: 'checker',
  },
  {
    id: 'vinyl-sleeve',
    name: 'Piringan Vinyl',
    subtitle: 'Sampul LP indie & alur piringan',
    swatchPrimary: '#EBE0CC',
    swatchSecondary: '#C84B31',
    style: 'vinyl',
  },
  {
    id: 'tarot-night',
    name: 'Tarot Langit',
    subtitle: 'Lengkung emas, bulan & rasi',
    swatchPrimary: '#0E1329',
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

function getColumnRanges(layout: LayoutSpec): readonly { x: number; width: number; column: 0 | 1 }[] {
  if (layout.isDoubleStrip) {
    const half = layout.canvasWidth / 2;
    return [
      { x: 0, width: half, column: 0 },
      { x: half, width: half, column: 1 },
    ];
  }
  return [{ x: 0, width: layout.canvasWidth, column: 0 }];
}

function traceRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radii: number | readonly [number, number, number, number],
): void {
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, radii as number | number[]);
  } else {
    ctx.rect(x, y, w, h);
  }
}

/** Defines the exact window path for a photo slot so templates can use arches, pills, or sharp panels. */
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
    const topArch = Math.min(82, Math.round(w * 0.17)) + pad;
    const bottomR = 16 + Math.max(0, pad);
    traceRoundedRect(ctx, x, y, w, h, [topArch, topArch, bottomR, bottomR]);
    return;
  }

  if (template.style === 'y2k') {
    traceRoundedRect(ctx, x, y, w, h, 26 + Math.max(0, pad));
    return;
  }

  if (
    template.style === 'polka' ||
    template.style === 'gingham' ||
    template.style === 'checker' ||
    template.style === 'arcade'
  ) {
    traceRoundedRect(ctx, x, y, w, h, 14 + Math.max(0, pad));
    return;
  }

  if (template.style === 'vinyl') {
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
    template.style === 'y2k' ||
    template.style === 'polka' ||
    template.style === 'gingham' ||
    template.style === 'checker' ||
    template.style === 'arcade' ||
    template.style === 'vinyl'
  ) {
    traceSlotShape(ctx, slot, template, 0);
    if (typeof ctx.clip === 'function') {
      ctx.clip();
    }
  }
}

function drawCircle(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
}

function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  color: string,
  strokeColor?: string,
): void {
  const inner = outerR * 0.24;
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const angle = (i * Math.PI) / 4;
    const r = i % 2 === 0 ? outerR : inner;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  if (strokeColor) {
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = Math.max(1.5, outerR * 0.08);
    ctx.stroke();
  }
}

function drawBarcode(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  color: string,
): void {
  const pattern = [2, 1, 1, 2, 3, 1, 2, 1, 1, 3, 1, 2, 1, 1, 2, 2, 1, 3, 1, 1, 2, 1, 2, 1, 3, 1, 2, 1, 1, 2];
  const totalUnits = pattern.reduce((acc, n) => acc + n, 0);
  const unit = width / totalUnits;
  let cursor = x;
  ctx.fillStyle = color;
  for (let i = 0; i < pattern.length; i += 1) {
    const w = pattern[i]! * unit;
    if (i % 2 === 0) {
      ctx.fillRect(cursor, y, Math.max(1.5, w - 0.5), height);
    }
    cursor += w;
  }
}

function drawZaggedReceiptEdge(
  ctx: CanvasRenderingContext2D,
  x: number,
  width: number,
  yEdge: number,
  toothH: number,
  isTop: boolean,
  bgShadow: string,
): void {
  const toothW = 22;
  ctx.fillStyle = bgShadow;
  ctx.beginPath();
  if (isTop) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x + width, 0);
    ctx.lineTo(x + width, toothH);
    for (let cx = x + width; cx > x; cx -= toothW) {
      const nextX = Math.max(x, cx - toothW);
      const midX = (cx + nextX) / 2;
      ctx.lineTo(midX, 2);
      ctx.lineTo(nextX, toothH);
    }
    ctx.closePath();
  } else {
    ctx.moveTo(x, yEdge);
    ctx.lineTo(x + width, yEdge);
    ctx.lineTo(x + width, yEdge - toothH);
    for (let cx = x + width; cx > x; cx -= toothW) {
      const nextX = Math.max(x, cx - toothW);
      const midX = (cx + nextX) / 2;
      ctx.lineTo(midX, yEdge - 2);
      ctx.lineTo(nextX, yEdge - toothH);
    }
    ctx.closePath();
  }
  ctx.fill();
}

function drawSatinBow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  fill: string,
  deep: string,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Flowing ribbon tails
  ctx.fillStyle = deep;
  ctx.beginPath();
  ctx.moveTo(-size * 0.16, size * 0.18);
  ctx.lineTo(-size * 0.78, size * 1.12);
  ctx.lineTo(-size * 0.42, size * 0.96);
  ctx.lineTo(-size * 0.28, size * 1.24);
  ctx.lineTo(-size * 0.02, size * 0.25);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(size * 0.16, size * 0.18);
  ctx.lineTo(size * 0.78, size * 1.12);
  ctx.lineTo(size * 0.42, size * 0.96);
  ctx.lineTo(size * 0.28, size * 1.24);
  ctx.lineTo(size * 0.02, size * 0.25);
  ctx.closePath();
  ctx.fill();

  // Outer bow loops
  ctx.fillStyle = fill;
  ctx.strokeStyle = deep;
  ctx.lineWidth = Math.max(1.8, size * 0.09);

  for (const dir of [-1, 1] as const) {
    ctx.beginPath();
    ctx.ellipse(dir * size * 0.62, -size * 0.02, size * 0.62, size * 0.38, dir * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Inner silk sheen
    ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
    ctx.beginPath();
    ctx.ellipse(dir * size * 0.56, -size * 0.12, size * 0.26, size * 0.11, dir * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = fill;
  }

  // Center pearl knot
  drawCircle(ctx, 0, 0, size * 0.25, '#FFF8FA');
  ctx.strokeStyle = deep;
  ctx.lineWidth = Math.max(1.5, size * 0.08);
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.25, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}

function drawWashiTape(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
  angle: number,
  fill: string,
  stripeColor: string,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.globalAlpha = 0.82;

  const hw = w / 2;
  const hh = h / 2;
  const teeth = 5;
  const stepY = h / teeth;

  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(-hw, -hh);
  ctx.lineTo(hw, -hh);
  for (let i = 0; i < teeth; i += 1) {
    const yMid = -hh + (i + 0.5) * stepY;
    const yEnd = -hh + (i + 1) * stepY;
    ctx.lineTo(hw - 6, yMid);
    ctx.lineTo(hw, yEnd);
  }
  ctx.lineTo(-hw, hh);
  for (let i = teeth - 1; i >= 0; i -= 1) {
    const yMid = -hh + (i + 0.5) * stepY;
    const yStart = -hh + i * stepY;
    ctx.lineTo(-hw + 6, yMid);
    ctx.lineTo(-hw, yStart);
  }
  ctx.closePath();
  ctx.fill();

  // Subtle diagonal stripe pattern inside tape
  ctx.strokeStyle = stripeColor;
  ctx.lineWidth = 3;
  for (let sx = -hw + 12; sx < hw - 8; sx += 16) {
    ctx.beginPath();
    ctx.moveTo(sx, -hh + 3);
    ctx.lineTo(sx - 8, hh - 3);
    ctx.stroke();
  }

  ctx.restore();
}

function drawCopperRivet(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
  ctx.save();
  if (typeof ctx.createRadialGradient === 'function') {
    const grad = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.1, cx, cy, r);
    grad.addColorStop(0, '#FFE4A8');
    grad.addColorStop(0.55, '#C87D3B');
    grad.addColorStop(1, '#5D3316');
    ctx.fillStyle = grad;
  } else {
    ctx.fillStyle = '#C87D3B';
  }
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#3B1E0A';
  ctx.lineWidth = 2;
  ctx.stroke();

  drawCircle(ctx, cx, cy, r * 0.34, '#6A3B19');
  drawCircle(ctx, cx - r * 0.14, cy - r * 0.14, r * 0.14, '#FFE9B8');
  ctx.restore();
}

function drawRetroWindowBtn(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  symbol: '_' | 'sq' | 'x',
): void {
  ctx.fillStyle = '#C8CCD0';
  ctx.fillRect(x, y, size, size);
  // 3D raised bevel
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(x, y, size, 2);
  ctx.fillRect(x, y, 2, size);
  ctx.fillStyle = '#404448';
  ctx.fillRect(x, y + size - 2, size, 2);
  ctx.fillRect(x + size - 2, y, 2, size);

  ctx.strokeStyle = '#111111';
  ctx.lineWidth = 2.2;
  if (symbol === '_') {
    ctx.beginPath();
    ctx.moveTo(x + 5, y + size - 6);
    ctx.lineTo(x + size - 5, y + size - 6);
    ctx.stroke();
  } else if (symbol === 'sq') {
    ctx.strokeRect(x + 5, y + 5, size - 10, size - 10);
  } else {
    ctx.beginPath();
    ctx.moveTo(x + 5, y + 5);
    ctx.lineTo(x + size - 5, y + size - 5);
    ctx.moveTo(x + size - 5, y + 5);
    ctx.lineTo(x + 5, y + size - 5);
    ctx.stroke();
  }
}

function drawComicBurst(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  label: string,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.14);

  const pts = 12;
  const traceBurst = (ox: number, oy: number) => {
    ctx.beginPath();
    for (let i = 0; i < pts * 2; i += 1) {
      const a = (i * Math.PI) / pts;
      const r = i % 2 === 0 ? outerR : innerR;
      const px = ox + Math.cos(a) * r;
      const py = oy + Math.sin(a) * r * 0.72;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  };

  // Hard black comic shadow
  traceBurst(5, 6);
  ctx.fillStyle = '#141414';
  ctx.fill();

  traceBurst(0, 0);
  ctx.fillStyle = '#E52521';
  ctx.fill();
  ctx.strokeStyle = '#141414';
  ctx.lineWidth = 3.5;
  ctx.stroke();

  ctx.fillStyle = '#FFFDF5';
  ctx.font = '900 22px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 0, 1);
  ctx.restore();
}

function drawVinylDisc(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
  ctx.save();
  drawCircle(ctx, cx, cy, r, '#161515');
  // Subtle concentric vinyl grooves
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.lineWidth = 1.5;
  for (let gr = r * 0.44; gr < r - 6; gr += 10) {
    ctx.beginPath();
    ctx.arc(cx, cy, gr, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Specular vinyl reflection wedge
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.arc(cx, cy, r - 2, -0.7, -0.15);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.arc(cx, cy, r - 2, Math.PI - 0.7, Math.PI - 0.15);
  ctx.closePath();
  ctx.fill();

  // Warm terracotta record label + center hole
  drawCircle(ctx, cx, cy, r * 0.36, '#C84B31');
  ctx.strokeStyle = '#F3E8D2';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.28, 0, Math.PI * 2);
  ctx.stroke();
  drawCircle(ctx, cx, cy, r * 0.09, '#EBE0CC');
  ctx.restore();
}

function drawCrescentMoon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  moonColor: string,
  cutColor: string,
  flip = false,
): void {
  drawCircle(ctx, cx, cy, r, moonColor);
  drawCircle(ctx, cx + (flip ? -r * 0.42 : r * 0.42), cy - r * 0.12, r * 0.85, cutColor);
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
    size -= 4;
  }
  ctx.font = fontTemplate(minSize);
  return minSize;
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

    if (template.style === 'polka') {
      const bg = isInverted ? '#4A2E23' : '#A8CEE8';
      const dot = isInverted ? '#A8CEE8' : '#4A2E23';
      const softDot = isInverted ? 'rgba(255, 245, 232, 0.22)' : 'rgba(255, 255, 255, 0.45)';
      ctx.fillStyle = bg;
      ctx.fillRect(col.x, 0, col.width, h);

      // Bold staggered full-field polka dots visible along edges and gutters!
      let row = 0;
      for (let y = 26; y < h; y += 64) {
        const offsetX = row % 2 === 0 ? 22 : 54;
        for (let x = col.x + offsetX; x < col.x + col.width - 10; x += 68) {
          const isAccent = (row + Math.floor((x - col.x) / 68)) % 3 === 0;
          drawCircle(ctx, x, y, isAccent ? 13 : 9, isAccent ? dot : softDot);
        }
        row += 1;
      }
      continue;
    }

    if (template.style === 'receipt') {
      ctx.fillStyle = '#FAF8F2';
      ctx.fillRect(col.x, 0, col.width, h);

      // Subtle thermal paper sheen & top/bottom jagged torn teeth
      drawZaggedReceiptEdge(ctx, col.x, col.width, h, 12, true, '#DDD9CE');
      drawZaggedReceiptEdge(ctx, col.x, col.width, h, 12, false, '#DDD9CE');

      // Top thermal header micro-copy centered cleanly above slot 1 (y=52+)
      ctx.fillStyle = '#242426';
      ctx.font = '700 15px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('** BILIK PHOTO MART · 4R **', col.x + col.width / 2, 30);
      continue;
    }

    if (template.style === 'y2k') {
      // Vibrant iridescent Y2K Aura Gradient Mesh
      const baseGrad = ctx.createLinearGradient(col.x, 0, col.x + col.width, h);
      baseGrad.addColorStop(0, '#E8DEFF');
      baseGrad.addColorStop(0.45, '#FFD6EE');
      baseGrad.addColorStop(1, '#C9F2FF');
      ctx.fillStyle = baseGrad;
      ctx.fillRect(col.x, 0, col.width, h);

      if (typeof ctx.createRadialGradient === 'function') {
        const blobs: readonly [number, number, number, string][] = [
          [col.x + col.width * 0.2, h * 0.16, col.width * 0.72, 'rgba(255, 110, 199, 0.48)'],
          [col.x + col.width * 0.85, h * 0.52, col.width * 0.76, 'rgba(110, 148, 255, 0.46)'],
          [col.x + col.width * 0.3, h * 0.86, col.width * 0.7, 'rgba(92, 232, 214, 0.44)'],
        ];
        for (const [bx, by, br, color] of blobs) {
          const rg = ctx.createRadialGradient(bx, by, 10, bx, by, br);
          rg.addColorStop(0, color);
          rg.addColorStop(1, 'rgba(255, 255, 255, 0)');
          ctx.fillStyle = rg;
          ctx.fillRect(col.x, 0, col.width, h);
        }
      }

      // Thin cyber grid + liquid chrome orbital ring accent
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 2;
      ctx.strokeRect(col.x + 18, 18, col.width - 36, h - 36);
      continue;
    }

    if (template.style === 'film') {
      ctx.fillStyle = '#141211';
      ctx.fillRect(col.x, 0, col.width, h);

      // Authentic bright translucent sprockets along both margins
      ctx.fillStyle = '#38332F';
      for (let y = 24; y < h - 24; y += 62) {
        traceRoundedRect(ctx, col.x + 13, y, 26, 36, 6);
        ctx.fill();
        traceRoundedRect(ctx, col.x + col.width - 39, y, 26, 36, 6);
        ctx.fill();
      }
      // Subtle amber film stock rails
      ctx.fillStyle = 'rgba(242, 169, 59, 0.32)';
      ctx.fillRect(col.x + 44, 0, 2, h);
      ctx.fillRect(col.x + col.width - 46, 0, 2, h);
      continue;
    }

    if (template.style === 'vhs') {
      ctx.fillStyle = '#101418';
      ctx.fillRect(col.x, 0, col.width, h);

      // Subtle horizontal CRT scanlines
      ctx.fillStyle = 'rgba(255, 255, 255, 0.032)';
      for (let y = 0; y < h; y += 8) {
        ctx.fillRect(col.x, y, col.width, 3);
      }

      // Outer viewfinder technical border
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
      ctx.lineWidth = 2;
      ctx.strokeRect(col.x + 18, 18, col.width - 36, h - 36);
      continue;
    }

    if (template.style === 'retro-os') {
      ctx.fillStyle = '#C8CCD0';
      ctx.fillRect(col.x, 0, col.width, h);

      // Classic 3D beveled outer desktop window border
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(col.x + 6, 6, col.width - 12, 5);
      ctx.fillRect(col.x + 6, 6, 5, h - 12);
      ctx.fillStyle = '#505458';
      ctx.fillRect(col.x + 6, h - 11, col.width - 12, 5);
      ctx.fillRect(col.x + col.width - 11, 6, 5, h - 12);

      // Iconic Royal-Blue-to-Cyan OS 98 Titlebar across top
      const barX = col.x + 15;
      const barW = col.width - 30;
      const tbGrad = ctx.createLinearGradient(barX, 14, barX + barW, 14);
      tbGrad.addColorStop(0, '#0A248A');
      tbGrad.addColorStop(1, '#3B82C4');
      ctx.fillStyle = tbGrad;
      ctx.fillRect(barX, 14, barW, 30);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 15px "IBM Plex Mono", monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('BILIK_98.EXE', barX + 10, 29);

      drawRetroWindowBtn(ctx, barX + barW - 76, 18, 22, '_');
      drawRetroWindowBtn(ctx, barX + barW - 51, 18, 22, 'sq');
      drawRetroWindowBtn(ctx, barX + barW - 26, 18, 22, 'x');
      continue;
    }

    if (template.style === 'comic') {
      ctx.fillStyle = '#FFD83D';
      ctx.fillRect(col.x, 0, col.width, h);

      // Vibrant Ben-Day halftone dot clusters along edges & gutters
      let rIdx = 0;
      for (let y = 16; y < h; y += 30) {
        for (let x = col.x + (rIdx % 2 === 0 ? 14 : 29); x < col.x + col.width - 10; x += 30) {
          const distEdge = Math.min(x - col.x, col.x + col.width - x);
          if (distEdge < 74 || y < 90 || y > h - 180) {
            const radius = distEdge < 34 ? 7.5 : 4.5;
            drawCircle(ctx, x, y, radius, 'rgba(229, 37, 33, 0.34)');
          }
        }
        rIdx += 1;
      }

      // Thick comic ink frame border
      ctx.strokeStyle = '#141414';
      ctx.lineWidth = 8;
      ctx.strokeRect(col.x + 12, 12, col.width - 24, h - 24);
      continue;
    }

    if (template.style === 'magazine') {
      ctx.fillStyle = '#F7F3EB';
      ctx.fillRect(col.x, 0, col.width, h);

      // Bold high-fashion crimson editorial top bar & left accent rule
      ctx.fillStyle = '#C81D25';
      ctx.fillRect(col.x, 0, col.width, 10);
      ctx.fillRect(col.x + 24, 38, col.width - 48, 3);
      ctx.fillStyle = '#161616';
      ctx.font = '700 15px "IBM Plex Mono", monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('BILIK EDITION', col.x + 26, 25);
      ctx.textAlign = 'right';
      ctx.fillText('SPECIAL ISSUE · 4R', col.x + col.width - 26, 25);
      continue;
    }

    if (template.style === 'coquette') {
      ctx.fillStyle = '#FDECF2';
      ctx.fillRect(col.x, 0, col.width, h);

      // Soft pastel blush gingham pattern
      ctx.fillStyle = 'rgba(232, 134, 168, 0.16)';
      for (let x = col.x; x < col.x + col.width; x += 56) {
        ctx.fillRect(x, 0, 28, h);
      }
      for (let y = 0; y < h; y += 56) {
        ctx.fillRect(col.x, y, col.width, 28);
      }

      // Scalloped white eyelet lace edge border
      for (let y = 20; y < h - 10; y += 36) {
        drawCircle(ctx, col.x + 12, y, 16, '#FFFFFF');
        drawCircle(ctx, col.x + col.width - 12, y, 16, '#FFFFFF');
      }
      for (let x = col.x + 24; x < col.x + col.width - 12; x += 36) {
        drawCircle(ctx, x, 12, 14, '#FFFFFF');
        drawCircle(ctx, x, h - 12, 14, '#FFFFFF');
      }
      continue;
    }

    if (template.style === 'scrapbook') {
      ctx.fillStyle = '#F5EDD9';
      ctx.fillRect(col.x, 0, col.width, h);

      // Graph-paper journal grid lines
      ctx.strokeStyle = 'rgba(112, 138, 162, 0.22)';
      ctx.lineWidth = 1.5;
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
      // Red notebook margin line
      ctx.strokeStyle = 'rgba(224, 109, 83, 0.42)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(col.x + 34, 0);
      ctx.lineTo(col.x + 34, h);
      ctx.stroke();
      continue;
    }

    if (template.style === 'gingham') {
      ctx.fillStyle = '#F4F8EC';
      ctx.fillRect(col.x, 0, col.width, h);

      // Authentic woven 3-tone café matcha gingham plaid
      const step = 64;
      ctx.fillStyle = 'rgba(138, 179, 114, 0.34)';
      for (let x = col.x; x < col.x + col.width; x += step) {
        ctx.fillRect(x, 0, step / 2, h);
      }
      for (let y = 0; y < h; y += step) {
        ctx.fillRect(col.x, y, col.width, step / 2);
      }
      continue;
    }

    if (template.style === 'arcade') {
      const grad = ctx.createLinearGradient(col.x, 0, col.x, h);
      grad.addColorStop(0, '#100824');
      grad.addColorStop(0.55, '#1D0E3D');
      grad.addColorStop(1, '#2D1048');
      ctx.fillStyle = grad;
      ctx.fillRect(col.x, 0, col.width, h);

      // Synthwave magenta grid lines
      ctx.strokeStyle = 'rgba(255, 46, 147, 0.16)';
      ctx.lineWidth = 1.5;
      for (let x = col.x + 30; x < col.x + col.width; x += 48) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = 30; y < h; y += 48) {
        ctx.beginPath();
        ctx.moveTo(col.x, y);
        ctx.lineTo(col.x + col.width, y);
        ctx.stroke();
      }

      // Outer glowing neon cyan border
      ctx.save();
      ctx.shadowColor = '#00F0FF';
      ctx.shadowBlur = 14;
      ctx.strokeStyle = '#00F0FF';
      ctx.lineWidth = 4;
      traceRoundedRect(ctx, col.x + 16, 16, col.width - 32, h - 32, 16);
      ctx.stroke();
      ctx.restore();
      continue;
    }

    if (template.style === 'denim') {
      ctx.fillStyle = '#223857';
      ctx.fillRect(col.x, 0, col.width, h);

      // Diagonal indigo denim twill weave
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
      ctx.lineWidth = 4;
      for (let d = -h; d < col.width + h; d += 18) {
        ctx.beginPath();
        ctx.moveTo(col.x + d, 0);
        ctx.lineTo(col.x + d - 280, h);
        ctx.stroke();
      }

      // Double amber saddle stitching
      ctx.save();
      ctx.strokeStyle = '#E8B24B';
      ctx.lineWidth = 3.5;
      ctx.setLineDash([14, 9]);
      ctx.strokeRect(col.x + 20, 20, col.width - 40, h - 40);
      ctx.strokeStyle = 'rgba(232, 178, 75, 0.52)';
      ctx.lineWidth = 2;
      ctx.strokeRect(col.x + 30, 30, col.width - 60, h - 60);
      ctx.restore();

      // 4 embossed copper jeans rivets at corners
      drawCopperRivet(ctx, col.x + 36, 36, 13);
      drawCopperRivet(ctx, col.x + col.width - 36, 36, 13);
      drawCopperRivet(ctx, col.x + 36, h - 36, 13);
      drawCopperRivet(ctx, col.x + col.width - 36, h - 36, 13);
      continue;
    }

    if (template.style === 'checker') {
      const bg = isInverted ? '#1C1715' : '#FFF5E1';
      const darkSq = isInverted ? '#F2B84B' : '#1C1715';
      ctx.fillStyle = bg;
      ctx.fillRect(col.x, 0, col.width, h);

      // Bold dual-row 50s retro diner checkerboard along both sides
      const sq = 22;
      for (let y = 0; y < h; y += sq) {
        const rowEven = Math.floor(y / sq) % 2 === 0;
        for (let k = 0; k < 2; k += 1) {
          ctx.fillStyle = (rowEven ? k % 2 === 0 : k % 2 === 1) ? darkSq : bg;
          ctx.fillRect(col.x + k * sq, y, sq, sq);
          ctx.fillStyle = (rowEven ? k % 2 === 1 : k % 2 === 0) ? darkSq : bg;
          ctx.fillRect(col.x + col.width - (k + 1) * sq, y, sq, sq);
        }
      }

      // Iconic cherry-red diner pinstripe framing the checkerboard
      ctx.fillStyle = '#D62828';
      ctx.fillRect(col.x + sq * 2, 0, 5, h);
      ctx.fillRect(col.x + col.width - sq * 2 - 5, 0, 5, h);
      continue;
    }

    if (template.style === 'vinyl') {
      ctx.fillStyle = '#EBE0CC';
      ctx.fillRect(col.x, 0, col.width, h);

      // Warm terracotta color-block top band on LP sleeve
      ctx.fillStyle = '#C84B31';
      ctx.fillRect(col.x, 0, col.width, 42);
      ctx.fillStyle = '#FAF3E6';
      ctx.font = '700 15px "IBM Plex Mono", monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('SIDE A  ·  STEREO 45 RPM', col.x + 24, 21);

      // Peeking black vinyl disc behind the lower-right corner of the column
      ctx.save();
      ctx.beginPath();
      ctx.rect(col.x, 0, col.width, h);
      if (typeof ctx.clip === 'function') ctx.clip();
      drawVinylDisc(ctx, col.x + col.width - 28, h - 108, 168);
      ctx.restore();
      continue;
    }

    // Tarot Langit Malam
    if (typeof ctx.createRadialGradient === 'function') {
      const sky = ctx.createRadialGradient(
        col.x + col.width / 2,
        h * 0.42,
        40,
        col.x + col.width / 2,
        h * 0.5,
        h * 0.72,
      );
      sky.addColorStop(0, '#1B2552');
      sky.addColorStop(1, '#090D1F');
      ctx.fillStyle = sky;
    } else {
      ctx.fillStyle = '#0E1329';
    }
    ctx.fillRect(col.x, 0, col.width, h);

    // Ornate double gold tarot border + starlight dust
    ctx.strokeStyle = 'rgba(243, 207, 122, 0.72)';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(col.x + 18, 18, col.width - 36, h - 36);
    ctx.strokeStyle = 'rgba(243, 207, 122, 0.36)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(col.x + 26, 26, col.width - 52, h - 52);

    // Constellation lines & twinkling golden stars down margins
    for (let y = 78; y < h - 80; y += 170) {
      drawFourPointStar(ctx, col.x + 26, y, 12, '#F3CF7A');
      drawFourPointStar(ctx, col.x + col.width - 26, y + 80, 11, '#F3CF7A');
      drawCircle(ctx, col.x + 38, y + 48, 3, 'rgba(243, 207, 122, 0.75)');
      drawCircle(ctx, col.x + col.width - 38, y + 26, 3, 'rgba(243, 207, 122, 0.75)');
    }
  }

  // Paint tailored photo mats / frames underneath each slot!
  for (const slot of layout.slots) {
    if (template.style === 'polka' || template.style === 'gingham') {
      ctx.save();
      ctx.shadowColor = 'rgba(24, 18, 14, 0.16)';
      ctx.shadowBlur = 12;
      ctx.shadowOffsetY = 5;
      ctx.fillStyle = '#FFFFFF';
      traceSlotShape(ctx, slot, template, 10);
      ctx.fill();
      ctx.restore();
    } else if (template.style === 'receipt') {
      ctx.fillStyle = '#18181B';
      ctx.fillRect(slot.x - 4, slot.y - 4, slot.width + 8, slot.height + 8);
    } else if (template.style === 'y2k') {
      ctx.fillStyle = '#FFFFFF';
      traceSlotShape(ctx, slot, template, 8);
      ctx.fill();
      ctx.strokeStyle = '#7385B0';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    } else if (template.style === 'film') {
      ctx.fillStyle = '#2B2623';
      ctx.fillRect(slot.x - 3, slot.y - 3, slot.width + 6, slot.height + 6);
    } else if (template.style === 'vhs') {
      ctx.fillStyle = '#262F38';
      ctx.fillRect(slot.x - 3, slot.y - 3, slot.width + 6, slot.height + 6);
    } else if (template.style === 'retro-os') {
      // Classic sunken 3D bevel around photo well
      ctx.fillStyle = '#505458';
      ctx.fillRect(slot.x - 5, slot.y - 5, slot.width + 10, slot.height + 10);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(slot.x - 2, slot.y - 2, slot.width + 7, slot.height + 7);
    } else if (template.style === 'comic') {
      // Hard solid offset comic panel drop shadow + thick ink outline
      ctx.fillStyle = '#141414';
      ctx.fillRect(slot.x + 8, slot.y + 8, slot.width + 6, slot.height + 6);
      ctx.fillStyle = '#141414';
      ctx.fillRect(slot.x - 7, slot.y - 7, slot.width + 14, slot.height + 14);
    } else if (template.style === 'magazine') {
      ctx.fillStyle = '#181818';
      ctx.fillRect(slot.x - 3, slot.y - 3, slot.width + 6, slot.height + 6);
    } else if (template.style === 'coquette') {
      ctx.fillStyle = '#FFFFFF';
      traceSlotShape(ctx, slot, template, 10);
      ctx.fill();
      ctx.strokeStyle = '#E58FA9';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    } else if (template.style === 'scrapbook') {
      ctx.save();
      ctx.shadowColor = 'rgba(42, 30, 18, 0.22)';
      ctx.shadowBlur = 14;
      ctx.shadowOffsetX = 3;
      ctx.shadowOffsetY = 6;
      ctx.fillStyle = '#FFFDF9';
      ctx.fillRect(slot.x - 10, slot.y - 10, slot.width + 20, slot.height + 24);
      ctx.restore();
    } else if (template.style === 'arcade') {
      ctx.save();
      const neonColor = slot.sourceIndex % 2 === 0 ? '#00F0FF' : '#FF2E93';
      ctx.shadowColor = neonColor;
      ctx.shadowBlur = 16;
      ctx.strokeStyle = neonColor;
      ctx.lineWidth = 5;
      traceSlotShape(ctx, slot, template, 4);
      ctx.stroke();
      ctx.restore();
    } else if (template.style === 'denim') {
      ctx.fillStyle = '#FAF5EB';
      ctx.fillRect(slot.x - 8, slot.y - 8, slot.width + 16, slot.height + 16);
    } else if (template.style === 'checker') {
      ctx.fillStyle = '#FFFFFF';
      traceSlotShape(ctx, slot, template, 8);
      ctx.fill();
      ctx.strokeStyle = '#1C1715';
      ctx.lineWidth = 3;
      ctx.stroke();
    } else if (template.style === 'vinyl') {
      ctx.fillStyle = '#1A1817';
      traceSlotShape(ctx, slot, template, 6);
      ctx.fill();
    } else if (template.style === 'tarot') {
      ctx.strokeStyle = '#F3CF7A';
      ctx.lineWidth = 3.5;
      traceSlotShape(ctx, slot, template, 6);
      ctx.stroke();
    }
  }

  ctx.restore();
}

function drawBandTypography(
  ctx: CanvasRenderingContext2D,
  band: TitleBand,
  layout: LayoutSpec,
  template: TemplateSpec,
  cleanTitle: string,
  dateText: string | null,
): void {
  const cx = band.x + band.width / 2;
  const cy = band.y + band.height / 2;
  const isInverted = layout.isDoubleStrip && band.column === 1;
  const maxTextW = band.width - 120;

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (template.style === 'polka') {
    const plaqueBg = isInverted ? '#F8F2E7' : '#4A2E23';
    const plaqueInk = isInverted ? '#4A2E23' : '#FAF5EB';
    if (cleanTitle || dateText) {
      const pw = Math.min(band.width - 96, 450);
      const ph = 128;
      ctx.fillStyle = plaqueBg;
      traceRoundedRect(ctx, cx - pw / 2, cy - ph / 2, pw, ph, 26);
      ctx.fill();
    }
    if (cleanTitle) {
      const base = band.width > 700 ? 94 : 76;
      fitFontSize(ctx, cleanTitle, base, 24, (s) => `${s}px "Great Vibes", "Playfair Display", Georgia, serif`, maxTextW - 36);
      const measured = ctx.measureText(cleanTitle).width;
      const titleY = dateText ? cy - 12 : cy;
      ctx.fillStyle = plaqueInk;
      ctx.fillText(cleanTitle, cx, titleY);

      const dotOffset = Math.min(band.width / 2 - 74, measured / 2 + 24);
      drawCircle(ctx, cx - dotOffset, titleY, 6, plaqueInk);
      drawCircle(ctx, cx + dotOffset, titleY, 6, plaqueInk);
    }
    if (dateText) {
      ctx.fillStyle = plaqueInk;
      ctx.font = '600 19px "IBM Plex Mono", monospace';
      ctx.fillText(dateText, cx, cleanTitle ? cy + 40 : cy);
    }
    ctx.restore();
    return;
  }

  if (template.style === 'receipt') {
    const ruleW = Math.min(band.width - 80, 480);
    ctx.strokeStyle = '#18181B';
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.moveTo(cx - ruleW / 2, cy - 68);
    ctx.lineTo(cx + ruleW / 2, cy - 68);
    ctx.stroke();
    ctx.setLineDash([]);

    const heading = cleanTitle ? `*** ${cleanTitle.toUpperCase()} ***` : '*** BILIK PHOTO ***';
    fitFontSize(ctx, heading, 28, 17, (s) => `700 ${s}px "IBM Plex Mono", monospace`, ruleW);
    ctx.fillStyle = '#18181B';
    ctx.fillText(heading, cx, cy - 42);

    const barW = Math.min(band.width - 130, 340);
    drawBarcode(ctx, cx - barW / 2, cy - 18, barW, 46, '#18181B');

    ctx.fillStyle = '#3F3F46';
    ctx.font = '600 17px "IBM Plex Mono", monospace';
    ctx.fillText(
      `TOTAL: Rp0  ·  ${dateText ?? 'TERIMA KASIH'}`,
      cx,
      cy + 48,
    );
    ctx.restore();
    return;
  }

  if (template.style === 'y2k') {
    const pw = Math.min(band.width - 96, 460);
    const ph = 118;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
    traceRoundedRect(ctx, cx - pw / 2, cy - ph / 2, pw, ph, 58);
    ctx.fill();
    ctx.strokeStyle = '#5F71A8';
    ctx.lineWidth = 3;
    ctx.stroke();

    drawFourPointStar(ctx, cx - pw / 2 + 28, cy, 14, '#FF68C2');
    drawFourPointStar(ctx, cx + pw / 2 - 28, cy, 14, '#6B88FF');

    if (cleanTitle) {
      fitFontSize(ctx, cleanTitle.toUpperCase(), 38, 22, (s) => `800 ${s}px "Inter", sans-serif`, pw - 96);
      ctx.fillStyle = '#1E2547';
      ctx.fillText(cleanTitle.toUpperCase(), cx, dateText ? cy - 14 : cy);
    }
    if (dateText) {
      ctx.fillStyle = '#536294';
      ctx.font = '700 18px "IBM Plex Mono", monospace';
      ctx.fillText(`Y2K // ${dateText}`, cx, cleanTitle ? cy + 26 : cy);
    }
    ctx.restore();
    return;
  }

  if (template.style === 'film') {
    const heading = cleanTitle ? cleanTitle.toUpperCase() : '';
    if (heading) {
      fitFontSize(ctx, heading, 50, 28, (s) => `700 ${s}px "Playfair Display", Georgia, serif`, maxTextW);
      ctx.fillStyle = '#F2A93B';
      ctx.fillText(heading, cx, dateText ? cy - 16 : cy);
    }
    if (dateText) {
      ctx.fillStyle = '#C7B8A8';
      ctx.font = '600 20px "IBM Plex Mono", monospace';
      ctx.fillText(`ISO 400  //  ${dateText}`, cx, heading ? cy + 36 : cy);
    }
    ctx.restore();
    return;
  }

  if (template.style === 'vhs') {
    // Glowing REC dot + VCR monospace readout
    ctx.save();
    ctx.shadowColor = '#FF3B30';
    ctx.shadowBlur = 14;
    drawCircle(ctx, cx - 122, cy - 36, 9, '#FF3B30');
    ctx.restore();

    ctx.fillStyle = '#FF6961';
    ctx.font = '700 20px "IBM Plex Mono", monospace';
    ctx.fillText('REC  ●  SP  PLAY ▶', cx + 16, cy - 36);

    const heading = cleanTitle ? cleanTitle.toUpperCase() : 'VHS MEMORIES';
    fitFontSize(ctx, heading, 36, 22, (s) => `700 ${s}px "IBM Plex Mono", monospace`, maxTextW);
    ctx.fillStyle = '#F5F7FA';
    ctx.fillText(heading, cx, cy + 8);

    if (dateText) {
      ctx.fillStyle = '#7CE89E';
      ctx.font = '600 19px "IBM Plex Mono", monospace';
      ctx.fillText(`00:04:19  //  ${dateText}`, cx, cy + 46);
    }
    ctx.restore();
    return;
  }

  if (template.style === 'retro-os') {
    const pw = Math.min(band.width - 88, 460);
    const ph = 112;
    // Recessed classic Windows dialog panel
    ctx.fillStyle = '#E4E6E8';
    ctx.fillRect(cx - pw / 2, cy - ph / 2, pw, ph);
    ctx.fillStyle = '#505458';
    ctx.fillRect(cx - pw / 2, cy - ph / 2, pw, 3);
    ctx.fillRect(cx - pw / 2, cy - ph / 2, 3, ph);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(cx - pw / 2, cy + ph / 2 - 3, pw, 3);
    ctx.fillRect(cx + pw / 2 - 3, cy - ph / 2, 3, ph);

    const heading = cleanTitle || 'Bilik_Photo.bmp';
    fitFontSize(ctx, heading, 34, 20, (s) => `700 ${s}px "IBM Plex Mono", monospace`, pw - 40);
    ctx.fillStyle = '#0A248A';
    ctx.fillText(heading, cx, dateText ? cy - 14 : cy);

    if (dateText) {
      ctx.fillStyle = '#33363A';
      ctx.font = '600 18px "IBM Plex Mono", monospace';
      ctx.fillText(`SAVED OK  [${dateText}]`, cx, cy + 28);
    }
    ctx.restore();
    return;
  }

  if (template.style === 'comic') {
    const pw = Math.min(band.width - 96, 450);
    const ph = 114;
    ctx.translate(cx, cy);
    ctx.rotate(-0.025);
    ctx.fillStyle = '#141414';
    ctx.fillRect(-pw / 2 + 8, -ph / 2 + 8, pw, ph);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(-pw / 2, -ph / 2, pw, ph);
    ctx.strokeStyle = '#141414';
    ctx.lineWidth = 5;
    ctx.strokeRect(-pw / 2, -ph / 2, pw, ph);

    const heading = (cleanTitle || 'BILIK!').toUpperCase();
    fitFontSize(ctx, heading, 44, 24, (s) => `900 italic ${s}px "Inter", sans-serif`, pw - 36);
    ctx.fillStyle = '#E52521';
    ctx.fillText(heading, 3, dateText ? -10 : 3);
    ctx.fillStyle = '#141414';
    ctx.fillText(heading, 0, dateText ? -13 : 0);

    if (dateText) {
      ctx.fillStyle = '#141414';
      ctx.font = '700 18px "IBM Plex Mono", monospace';
      ctx.fillText(`VOL. 1  ·  ${dateText}`, 0, 32);
    }
    ctx.restore();
    return;
  }

  if (template.style === 'magazine') {
    const ruleW = Math.min(band.width - 80, 480);
    ctx.fillStyle = '#C81D25';
    ctx.fillRect(cx - ruleW / 2, cy - 62, ruleW, 5);

    const heading = (cleanTitle || 'BILIK').toUpperCase();
    fitFontSize(ctx, heading, 56, 28, (s) => `700 ${s}px "Playfair Display", Georgia, serif`, ruleW - 12);
    ctx.fillStyle = '#141414';
    ctx.fillText(heading, cx, cy - 14);

    // Mini magazine barcode + issue caption along bottom of band
    const barW = 128;
    drawBarcode(ctx, cx - ruleW / 2 + 6, cy + 22, barW, 34, '#141414');
    ctx.fillStyle = '#C81D25';
    ctx.font = '700 18px "IBM Plex Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`ISSUE NO. 01 · ${dateText ?? '4R'}`, cx + ruleW / 2 - 4, cy + 40);
    ctx.restore();
    return;
  }

  if (template.style === 'coquette') {
    if (cleanTitle) {
      fitFontSize(ctx, cleanTitle, 80, 38, (s) => `${s}px "Great Vibes", "Playfair Display", Georgia, serif`, maxTextW - 30);
      const measured = ctx.measureText(cleanTitle).width;
      const titleY = dateText ? cy - 14 : cy;
      ctx.fillStyle = '#9C2B56';
      ctx.fillText(cleanTitle, cx, titleY);

      const bowOffset = Math.min(band.width / 2 - 64, measured / 2 + 38);
      drawSatinBow(ctx, cx - bowOffset, titleY, 17, '#F38CB0', '#B33B67');
      drawSatinBow(ctx, cx + bowOffset, titleY, 17, '#F38CB0', '#B33B67');
    }
    if (dateText) {
      ctx.fillStyle = '#B84B70';
      ctx.font = '600 19px "IBM Plex Mono", monospace';
      ctx.fillText(`♡  ${dateText}  ♡`, cx, cleanTitle ? cy + 42 : cy);
    }
    ctx.restore();
    return;
  }

  if (template.style === 'scrapbook') {
    // Warm highlighter brushstroke behind journal title
    if (cleanTitle) {
      const strokeW = Math.min(band.width - 130, 360);
      ctx.fillStyle = 'rgba(247, 206, 98, 0.58)';
      traceRoundedRect(ctx, cx - strokeW / 2, cy - 18, strokeW, 24, 10);
      ctx.fill();

      fitFontSize(ctx, cleanTitle, 78, 36, (s) => `${s}px "Great Vibes", "Playfair Display", Georgia, serif`, maxTextW);
      ctx.fillStyle = '#2B221C';
      ctx.fillText(cleanTitle, cx, dateText ? cy - 14 : cy);
    }
    if (dateText) {
      ctx.fillStyle = '#8F4D3A';
      ctx.font = '600 19px "IBM Plex Mono", monospace';
      ctx.fillText(`MEMO · ${dateText}`, cx, cleanTitle ? cy + 40 : cy);
    }
    ctx.restore();
    return;
  }

  if (template.style === 'gingham') {
    const pw = Math.min(band.width - 96, 440);
    const ph = 120;
    ctx.fillStyle = '#FFFDF7';
    traceRoundedRect(ctx, cx - pw / 2, cy - ph / 2, pw, ph, 22);
    ctx.fill();
    ctx.strokeStyle = '#3B5E38';
    ctx.lineWidth = 3;
    ctx.stroke();

    if (cleanTitle) {
      fitFontSize(ctx, cleanTitle, 74, 34, (s) => `${s}px "Great Vibes", "Playfair Display", Georgia, serif`, pw - 40);
      ctx.fillStyle = '#2C4A29';
      ctx.fillText(cleanTitle, cx, dateText ? cy - 12 : cy);
    }
    if (dateText) {
      ctx.fillStyle = '#53784E';
      ctx.font = '600 19px "IBM Plex Mono", monospace';
      ctx.fillText(`MATCHA CLUB · ${dateText}`, cx, cleanTitle ? cy + 38 : cy);
    }
    ctx.restore();
    return;
  }

  if (template.style === 'arcade') {
    const heading = (cleanTitle || 'PLAYER 1').toUpperCase();
    ctx.save();
    ctx.shadowColor = '#FF2E93';
    ctx.shadowBlur = 16;
    fitFontSize(ctx, heading, 44, 24, (s) => `800 ${s}px "IBM Plex Mono", monospace`, maxTextW);
    ctx.fillStyle = '#FF62B2';
    ctx.fillText(heading, cx, dateText ? cy - 16 : cy);
    ctx.restore();

    ctx.fillStyle = '#00F0FF';
    ctx.font = '700 19px "IBM Plex Mono", monospace';
    ctx.fillText(`1UP  ★  ${dateText ?? 'HIGH SCORE'}`, cx, cy + 34);
    ctx.restore();
    return;
  }

  if (template.style === 'denim') {
    const pw = Math.min(band.width - 104, 430);
    const ph = 118;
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
      fitFontSize(ctx, cleanTitle.toUpperCase(), 42, 24, (s) => `700 ${s}px "Playfair Display", Georgia, serif`, pw - 42);
      ctx.fillStyle = '#FAF3E6';
      ctx.fillText(cleanTitle.toUpperCase(), cx, dateText ? cy - 12 : cy);
    }
    if (dateText) {
      ctx.fillStyle = '#F5D594';
      ctx.font = '600 18px "IBM Plex Mono", monospace';
      ctx.fillText(`QUALITY DENIM · ${dateText}`, cx, cleanTitle ? cy + 28 : cy);
    }
    ctx.restore();
    return;
  }

  if (template.style === 'checker') {
    const pw = Math.min(band.width - 108, 420);
    const ph = 114;
    ctx.fillStyle = '#D62828';
    traceRoundedRect(ctx, cx - pw / 2, cy - ph / 2, pw, ph, 56);
    ctx.fill();
    ctx.strokeStyle = '#FFF5E1';
    ctx.lineWidth = 4;
    ctx.stroke();

    if (cleanTitle) {
      fitFontSize(ctx, cleanTitle, 46, 26, (s) => `italic 700 ${s}px "Playfair Display", Georgia, serif`, pw - 64);
      ctx.fillStyle = '#FFF5E1';
      ctx.fillText(cleanTitle, cx, dateText ? cy - 12 : cy);
    }
    if (dateText) {
      ctx.fillStyle = '#FFE3A8';
      ctx.font = '700 18px "IBM Plex Mono", monospace';
      ctx.fillText(`★  ${dateText}  ★`, cx, cleanTitle ? cy + 30 : cy);
    }
    ctx.restore();
    return;
  }

  if (template.style === 'vinyl') {
    const pw = Math.min(band.width - 96, 440);
    ctx.fillStyle = '#FAF5EA';
    traceRoundedRect(ctx, cx - pw / 2, cy - 54, pw, 108, 12);
    ctx.fill();
    ctx.strokeStyle = '#221C18';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    if (cleanTitle) {
      fitFontSize(ctx, cleanTitle.toUpperCase(), 38, 22, (s) => `700 ${s}px "Playfair Display", Georgia, serif`, pw - 36);
      ctx.fillStyle = '#1E1916';
      ctx.fillText(cleanTitle.toUpperCase(), cx, dateText ? cy - 12 : cy);
    }
    if (dateText) {
      ctx.fillStyle = '#C84B31';
      ctx.font = '700 18px "IBM Plex Mono", monospace';
      ctx.fillText(`TRACK 01  ·  ${dateText}`, cx, cleanTitle ? cy + 28 : cy);
    }
    ctx.restore();
    return;
  }

  // Tarot Langit Malam
  let moonOffset = 120;
  if (cleanTitle) {
    const upper = cleanTitle.toUpperCase();
    fitFontSize(ctx, upper, 42, 22, (s) => `italic 700 ${s}px "Playfair Display", Georgia, serif`, maxTextW - 76);
    const measured = ctx.measureText(upper).width;
    moonOffset = Math.min(band.width / 2 - 46, Math.max(108, measured / 2 + 34));
    ctx.fillStyle = '#F3CF7A';
    ctx.fillText(upper, cx, dateText ? cy - 14 : cy);
  }
  const moonY = dateText ? cy - 14 : cy;
  drawCrescentMoon(ctx, cx - moonOffset, moonY, 14, '#F3CF7A', '#0E1329', false);
  drawCrescentMoon(ctx, cx + moonOffset, moonY, 14, '#F3CF7A', '#0E1329', true);
  if (dateText) {
    ctx.fillStyle = '#C6D0EA';
    ctx.font = '600 18px "IBM Plex Mono", monospace';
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

  // Foreground visual flair interacting directly with photo corners & edges (keeping center faces 100% clear!).
  if (template.style === 'film') {
    // Analog frame numbers & subtle warm orange film light-leak glow along right margin
    ctx.fillStyle = '#F2A93B';
    ctx.font = '600 20px "IBM Plex Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    layout.slots.forEach((slot) => {
      const code = `▶ ${String(slot.sourceIndex + 1).padStart(2, '0')}A`;
      ctx.fillText(code, slot.x + 2, slot.y - 6);
    });

    if (typeof ctx.createRadialGradient === 'function') {
      for (const col of cols) {
        const leak = ctx.createRadialGradient(
          col.x + col.width - 10,
          layout.canvasHeight * 0.28,
          12,
          col.x + col.width - 10,
          layout.canvasHeight * 0.28,
          col.width * 0.58,
        );
        leak.addColorStop(0, 'rgba(255, 86, 28, 0.26)');
        leak.addColorStop(0.45, 'rgba(255, 166, 48, 0.12)');
        leak.addColorStop(1, 'rgba(255, 166, 48, 0)');
        ctx.fillStyle = leak;
        ctx.fillRect(col.x, 0, col.width, layout.canvasHeight);
      }
    }
  }

  if (template.style === 'vhs') {
    // Authentic white camcorder viewfinder corner brackets INSIDE every photo slot!
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
    ctx.lineWidth = 3;
    const arm = 24;
    const inset = 16;
    layout.slots.forEach((slot, idx) => {
      const l = slot.x + inset;
      const r = slot.x + slot.width - inset;
      const t = slot.y + inset;
      const b = slot.y + slot.height - inset;
      ctx.beginPath();
      ctx.moveTo(l, t + arm);
      ctx.lineTo(l, t);
      ctx.lineTo(l + arm, t);
      ctx.moveTo(r - arm, t);
      ctx.lineTo(r, t);
      ctx.lineTo(r, t + arm);
      ctx.moveTo(l, b - arm);
      ctx.lineTo(l, b);
      ctx.lineTo(l + arm, b);
      ctx.moveTo(r - arm, b);
      ctx.lineTo(r, b);
      ctx.lineTo(r, b - arm);
      ctx.stroke();

      if (idx === 0 || (layout.isDoubleStrip && idx === layout.slots.length / 2)) {
        drawCircle(ctx, l + 14, t + 14, 6, '#FF3B30');
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '700 16px "IBM Plex Mono", monospace';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText('REC', l + 26, t + 14);
      }
    });
  }

  if (template.style === 'scrapbook') {
    // Translucent patterned washi masking tape physically taping photo corners!
    const tapeColors: readonly [string, string][] = [
      ['#E06D53', 'rgba(255, 248, 240, 0.55)'],
      ['#6E9B77', 'rgba(255, 255, 255, 0.45)'],
      ['#E8B949', 'rgba(255, 255, 255, 0.45)'],
      ['#7D9EC2', 'rgba(255, 255, 255, 0.45)'],
    ];
    layout.slots.forEach((slot, idx) => {
      const [fill, stripe] = tapeColors[idx % tapeColors.length]!;
      const leftCorner = idx % 2 === 0;
      const tx = leftCorner ? slot.x + 14 : slot.x + slot.width - 14;
      const ty = slot.y + 4;
      const angle = leftCorner ? -0.42 : 0.42;
      drawWashiTape(ctx, tx, ty, 96, 26, angle, fill, stripe);
    });
  }

  if (template.style === 'coquette') {
    // Satin bows delicately perched on alternating photo arch rims
    layout.slots.forEach((slot, idx) => {
      if (idx % 2 === 0) {
        drawSatinBow(ctx, slot.x + slot.width - 18, slot.y + 18, 20, '#F59BB8', '#BA416B');
      } else {
        drawSatinBow(ctx, slot.x + 18, slot.y + 18, 18, '#F8B4CB', '#BA416B');
      }
    });
  }

  if (template.style === 'y2k') {
    // Liquid chrome sparkles & cyber dots popping around photo corners
    layout.slots.forEach((slot, idx) => {
      const rightSide = idx % 2 === 0;
      const sx = rightSide ? slot.x + slot.width - 8 : slot.x + 8;
      const sy = slot.y + 10;
      drawFourPointStar(ctx, sx, sy, 22, '#FFFFFF', '#536294');
      drawFourPointStar(ctx, sx + (rightSide ? -22 : 22), sy + 20, 10, '#FF77C8');
    });
  }

  if (template.style === 'comic') {
    for (const col of cols) {
      drawComicBurst(ctx, col.x + col.width - 68, 72, 46, 28, 'SNAP!');
    }
  }

  if (template.style === 'tarot') {
    // Fine inner gold celestial arch border tracing every arched photo window
    ctx.strokeStyle = 'rgba(243, 207, 122, 0.85)';
    ctx.lineWidth = 2;
    for (const slot of layout.slots) {
      traceSlotShape(ctx, slot, template, 0);
      ctx.stroke();
      drawFourPointStar(ctx, slot.x + slot.width / 2, slot.y - 6, 9, '#F3CF7A');
    }
  }

  for (const band of layout.titleBands) {
    drawBandTypography(ctx, band, layout, template, cleanTitle, dateText);
  }

  // Subtle dashed center cut guide on same-background double strips so 4R prints split cleanly.
  const sameBgDouble =
    layout.isDoubleStrip && template.style !== 'polka' && template.style !== 'checker';
  if (showCutGuide && sameBgDouble) {
    const midX = layout.canvasWidth / 2;
    const isDarkBg =
      template.style === 'film' ||
      template.style === 'vhs' ||
      template.style === 'arcade' ||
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
