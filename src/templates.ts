import type { LayoutSpec, TemplateId, TemplateSpec, TitleBand } from './types';

export const TEMPLATES: readonly TemplateSpec[] = [
  {
    id: 'box-polka',
    name: 'Box Polka',
    subtitle: 'Biru & coklat tukar warna',
    swatchPrimary: '#BDD6E6',
    swatchSecondary: '#4A3128',
    style: 'polka',
  },
  {
    id: 'marun-polka',
    name: 'Marun Polka',
    subtitle: 'Krem & marun klasik',
    swatchPrimary: '#F3E9D8',
    swatchSecondary: '#8C232A',
    style: 'polka',
  },
  {
    id: 'matcha-polka',
    name: 'Matcha Polka',
    subtitle: 'Matcha lembut & espresso',
    swatchPrimary: '#D7E5CB',
    swatchSecondary: '#3B2C22',
    style: 'polka',
  },
  {
    id: 'film-35mm',
    name: 'Roll Film 35mm',
    subtitle: 'Sprocket & kode amber',
    swatchPrimary: '#161413',
    swatchSecondary: '#E8B949',
    style: 'film',
  },
  {
    id: 'checker-retro',
    name: 'Catur Retro',
    subtitle: 'Trim papan catur 2 warna',
    swatchPrimary: '#F7F1E3',
    swatchSecondary: '#261D19',
    style: 'checker',
  },
  {
    id: 'garis-studio',
    name: 'Garis Studio',
    subtitle: 'Pinstripe terakota & pita',
    swatchPrimary: '#F6EFE2',
    swatchSecondary: '#B84A39',
    style: 'stripe',
  },
  {
    id: 'kartu-pos',
    name: 'Kartu Pos',
    subtitle: 'Bingkai ganda & cap',
    swatchPrimary: '#F5EEDF',
    swatchSecondary: '#8C232A',
    style: 'postcard',
  },
  {
    id: 'zine-editorial',
    name: 'Zine Editorial',
    subtitle: 'Tajuk koran garis tegas',
    swatchPrimary: '#EFECE5',
    swatchSecondary: '#141414',
    style: 'zine',
  },
  {
    id: 'minimal-galeri',
    name: 'Minimalis Galeri',
    subtitle: 'Putih bersih fokus foto',
    swatchPrimary: '#FAF9F6',
    swatchSecondary: '#1D1D1F',
    style: 'minimal',
  },
  {
    id: 'coquette-lace',
    name: 'Pita Coquette',
    subtitle: 'Renda pastel & pita halus',
    swatchPrimary: '#FBEAF0',
    swatchSecondary: '#C85A7C',
    style: 'coquette',
  },
  {
    id: 'denim-stitch',
    name: 'Denim Jahit',
    subtitle: 'Indigo & jahitan emas',
    swatchPrimary: '#263B59',
    swatchSecondary: '#E8B857',
    style: 'denim',
  },
  {
    id: 'y2k-chrome',
    name: 'Krom Y2K',
    subtitle: 'Metalik perak & bintang',
    swatchPrimary: '#DDE3EC',
    swatchSecondary: '#2A3548',
    style: 'y2k',
  },
  {
    id: 'sakura-petal',
    name: 'Kelopak Sakura',
    subtitle: 'Blush lembut & kelopak',
    swatchPrimary: '#FCF1F3',
    swatchSecondary: '#8E2E48',
    style: 'sakura',
  },
  {
    id: 'kertas-koran',
    name: 'Koran Vintage',
    subtitle: 'Tajuk harian & kolom',
    swatchPrimary: '#EAE2D0',
    swatchSecondary: '#221F1B',
    style: 'newspaper',
  },
  {
    id: 'polaroid-krem',
    name: 'Instan Klasik',
    subtitle: 'Gading hangat & tulisan tangan',
    swatchPrimary: '#F7F4EC',
    swatchSecondary: '#332E2A',
    style: 'polaroid',
  },
  {
    id: 'midnight-star',
    name: 'Malam Berbintang',
    subtitle: 'Biru malam & bintang emas',
    swatchPrimary: '#12182B',
    swatchSecondary: '#F2D27A',
    style: 'midnight',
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
): void {
  const inner = outerR * 0.28;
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
}

function drawMiniBow(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number, color: string): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(-size * 0.65, 0, size * 0.65, size * 0.42, -0.18, 0, Math.PI * 2);
  ctx.ellipse(size * 0.65, 0, size * 0.65, size * 0.42, 0.18, 0, Math.PI * 2);
  ctx.fill();
  drawCircle(ctx, 0, 0, size * 0.26, color);
  ctx.restore();
}

function drawSakuraPetal(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  rot: number,
  color: string,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(0, 0, r, r * 0.56, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawRoundedRect(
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
      const bg = isInverted ? template.swatchSecondary : template.swatchPrimary;
      const dot = isInverted ? template.swatchPrimary : template.swatchSecondary;
      ctx.fillStyle = bg;
      ctx.fillRect(col.x, 0, col.width, h);

      const inset = layout.id === 'grid-2x2' || layout.id === 'grid-2x3' ? 28 : 26;
      const radius = 11;
      for (let y = 52; y < h - 30; y += 98) {
        drawCircle(ctx, col.x + inset, y, radius, dot);
        drawCircle(ctx, col.x + col.width - inset, y, radius, dot);
      }
      for (let x = col.x + 110; x < col.x + col.width - 90; x += 110) {
        drawCircle(ctx, x, 24, 9, dot);
        drawCircle(ctx, x, h - 24, 9, dot);
      }
      continue;
    }

    if (template.style === 'film') {
      ctx.fillStyle = '#161413';
      ctx.fillRect(col.x, 0, col.width, h);

      ctx.fillStyle = '#2E2A27';
      for (let y = 26; y < h - 26; y += 64) {
        drawRoundedRect(ctx, col.x + 14, y, 26, 36, 5);
        ctx.fill();
        drawRoundedRect(ctx, col.x + col.width - 40, y, 26, 36, 5);
        ctx.fill();
      }
      continue;
    }

    if (template.style === 'checker') {
      const bg = isInverted ? '#261D19' : '#F7F1E3';
      const c1 = isInverted ? '#E8B949' : '#261D19';
      const c2 = bg;
      ctx.fillStyle = bg;
      ctx.fillRect(col.x, 0, col.width, h);

      const sq = 34;
      for (let y = 0; y < h; y += sq) {
        const even = Math.floor(y / sq) % 2 === 0;
        ctx.fillStyle = even ? c1 : c2;
        ctx.fillRect(col.x, y, sq, sq);
        ctx.fillStyle = even ? c2 : c1;
        ctx.fillRect(col.x + col.width - sq, y, sq, sq);
      }
      continue;
    }

    if (template.style === 'stripe') {
      ctx.fillStyle = '#F6EFE2';
      ctx.fillRect(col.x, 0, col.width, h);
      ctx.fillStyle = '#E4C5B8';
      for (let x = col.x + 22; x < col.x + col.width; x += 52) {
        ctx.fillRect(x, 0, 11, h);
      }
      continue;
    }

    if (template.style === 'postcard') {
      ctx.fillStyle = '#F5EEDF';
      ctx.fillRect(col.x, 0, col.width, h);
      ctx.strokeStyle = '#7D6B5D';
      ctx.lineWidth = 3;
      ctx.strokeRect(col.x + 22, 22, col.width - 44, h - 44);
      ctx.strokeStyle = '#B8A798';
      ctx.lineWidth = 2;
      ctx.strokeRect(col.x + 34, 34, col.width - 68, h - 68);
      continue;
    }

    if (template.style === 'zine') {
      ctx.fillStyle = '#EFECE5';
      ctx.fillRect(col.x, 0, col.width, h);
      continue;
    }

    if (template.style === 'coquette') {
      ctx.fillStyle = '#FBEAF0';
      ctx.fillRect(col.x, 0, col.width, h);

      // Scalloped lace pearl trim along vertical sides.
      for (let y = 26; y < h - 18; y += 44) {
        drawCircle(ctx, col.x + 14, y, 16, '#FFF8FA');
        drawCircle(ctx, col.x + col.width - 14, y, 16, '#FFF8FA');
      }
      // Dashed rose stitching hairline.
      ctx.save();
      ctx.strokeStyle = '#DC7A98';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([10, 8]);
      ctx.strokeRect(col.x + 32, 26, col.width - 64, h - 52);
      ctx.restore();
      continue;
    }

    if (template.style === 'denim') {
      ctx.fillStyle = '#263B59';
      ctx.fillRect(col.x, 0, col.width, h);

      // Subtle indigo twill texture bands.
      ctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
      for (let y = 0; y < h; y += 16) {
        ctx.fillRect(col.x, y, col.width, 6);
      }
      // Double gold saddle stitching.
      ctx.save();
      ctx.strokeStyle = '#E8B857';
      ctx.lineWidth = 3;
      ctx.setLineDash([14, 10]);
      ctx.strokeRect(col.x + 24, 24, col.width - 48, h - 48);
      ctx.strokeStyle = 'rgba(232, 184, 87, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(col.x + 34, 34, col.width - 68, h - 68);
      ctx.restore();
      continue;
    }

    if (template.style === 'y2k') {
      const grad = ctx.createLinearGradient(col.x, 0, col.x + col.width, h);
      grad.addColorStop(0, '#D2DAE6');
      grad.addColorStop(0.5, '#F4F7FB');
      grad.addColorStop(1, '#C7D1E0');
      ctx.fillStyle = grad;
      ctx.fillRect(col.x, 0, col.width, h);

      // Subtle silver grid lines in margin.
      ctx.strokeStyle = 'rgba(42, 53, 72, 0.14)';
      ctx.lineWidth = 1.5;
      for (let y = 40; y < h; y += 120) {
        ctx.beginPath();
        ctx.moveTo(col.x + 14, y);
        ctx.lineTo(col.x + col.width - 14, y);
        ctx.stroke();
      }
      ctx.strokeStyle = '#536480';
      ctx.lineWidth = 3;
      ctx.strokeRect(col.x + 20, 20, col.width - 40, h - 40);

      // 4-point chrome stars at corners & margins.
      drawFourPointStar(ctx, col.x + 36, 36, 13, '#2A3548');
      drawFourPointStar(ctx, col.x + col.width - 36, 36, 13, '#2A3548');
      drawFourPointStar(ctx, col.x + 36, h - 36, 13, '#2A3548');
      drawFourPointStar(ctx, col.x + col.width - 36, h - 36, 13, '#2A3548');
      continue;
    }

    if (template.style === 'sakura') {
      ctx.fillStyle = '#FCF1F3';
      ctx.fillRect(col.x, 0, col.width, h);

      // Scattered drifting sakura petals down outer edges.
      for (let y = 64; y < h - 50; y += 140) {
        const flip = (Math.floor(y / 140) % 2) * 0.6 - 0.3;
        drawSakuraPetal(ctx, col.x + 26, y, 13, flip, '#F3B6C6');
        drawSakuraPetal(ctx, col.x + col.width - 26, y + 58, 12, -flip, '#EB9BB2');
      }
      drawSakuraPetal(ctx, col.x + 96, 26, 10, 0.4, '#F3B6C6');
      drawSakuraPetal(ctx, col.x + col.width - 96, h - 26, 10, -0.4, '#EB9BB2');
      continue;
    }

    if (template.style === 'newspaper') {
      ctx.fillStyle = '#EAE2D0';
      ctx.fillRect(col.x, 0, col.width, h);

      // Vintage broadsheet outer double rules.
      ctx.strokeStyle = '#221F1B';
      ctx.lineWidth = 3;
      ctx.strokeRect(col.x + 20, 20, col.width - 40, h - 40);
      ctx.lineWidth = 1.5;
      ctx.strokeRect(col.x + 28, 28, col.width - 56, h - 56);
      continue;
    }

    if (template.style === 'polaroid') {
      ctx.fillStyle = '#F7F4EC';
      ctx.fillRect(col.x, 0, col.width, h);
      continue;
    }

    if (template.style === 'midnight') {
      ctx.fillStyle = '#12182B';
      ctx.fillRect(col.x, 0, col.width, h);

      // Thin golden celestial frame + twinkling stars.
      ctx.strokeStyle = 'rgba(242, 210, 122, 0.52)';
      ctx.lineWidth = 2;
      ctx.strokeRect(col.x + 24, 24, col.width - 48, h - 48);

      for (let y = 78; y < h - 60; y += 160) {
        drawFourPointStar(ctx, col.x + 24, y, 10, '#F2D27A');
        drawFourPointStar(ctx, col.x + col.width - 24, y + 72, 9, '#F2D27A');
        drawCircle(ctx, col.x + 36, y + 48, 3, 'rgba(242, 210, 122, 0.65)');
        drawCircle(ctx, col.x + col.width - 36, y - 24, 3, 'rgba(242, 210, 122, 0.65)');
      }
      continue;
    }

    ctx.fillStyle = '#FAF9F6';
    ctx.fillRect(col.x, 0, col.width, h);
  }

  // Draw crisp photo slot mats / wells underneath photos.
  for (const slot of layout.slots) {
    if (
      template.style === 'checker' ||
      template.style === 'postcard' ||
      template.style === 'coquette' ||
      template.style === 'y2k'
    ) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(slot.x - 6, slot.y - 6, slot.width + 12, slot.height + 12);
    } else if (template.style === 'stripe') {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(slot.x - 8, slot.y - 8, slot.width + 16, slot.height + 16);
    } else if (template.style === 'zine' || template.style === 'newspaper') {
      ctx.fillStyle = '#141414';
      ctx.fillRect(slot.x - 5, slot.y - 5, slot.width + 10, slot.height + 10);
    } else if (template.style === 'film') {
      ctx.fillStyle = '#2B2623';
      ctx.fillRect(slot.x - 3, slot.y - 3, slot.width + 6, slot.height + 6);
    } else if (template.style === 'denim') {
      ctx.fillStyle = '#F7F4EC';
      ctx.fillRect(slot.x - 7, slot.y - 7, slot.width + 14, slot.height + 14);
    } else if (template.style === 'sakura') {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(slot.x - 7, slot.y - 7, slot.width + 14, slot.height + 14);
      ctx.strokeStyle = '#E8AFC0';
      ctx.lineWidth = 2;
      ctx.strokeRect(slot.x - 7, slot.y - 7, slot.width + 14, slot.height + 14);
    } else if (template.style === 'polaroid') {
      ctx.fillStyle = '#E6E1D5';
      ctx.fillRect(slot.x - 4, slot.y - 4, slot.width + 8, slot.height + 8);
    } else if (template.style === 'midnight') {
      ctx.strokeStyle = 'rgba(242, 210, 122, 0.72)';
      ctx.lineWidth = 3;
      ctx.strokeRect(slot.x - 4, slot.y - 4, slot.width + 8, slot.height + 8);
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
  const maxTextW = band.width - 130;

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (template.style === 'polka') {
    const ink = isInverted ? template.swatchPrimary : template.swatchSecondary;
    if (cleanTitle) {
      const base = band.width > 700 ? 112 : 84;
      fitFontSize(ctx, cleanTitle, base, 42, (s) => `${s}px "Great Vibes", "Playfair Display", Georgia, serif`, maxTextW);
      const measured = ctx.measureText(cleanTitle).width;
      const titleY = dateText ? cy - 16 : cy;
      ctx.fillStyle = ink;
      ctx.fillText(cleanTitle, cx, titleY);

      const dotOffset = Math.min(band.width / 2 - 48, measured / 2 + 28);
      drawCircle(ctx, cx - dotOffset, titleY, 8, ink);
      drawCircle(ctx, cx + dotOffset, titleY, 8, ink);
    }
    if (dateText) {
      ctx.fillStyle = ink;
      ctx.font = '600 22px "IBM Plex Mono", monospace';
      ctx.fillText(dateText, cx, cleanTitle ? cy + 44 : cy);
    }
    ctx.restore();
    return;
  }

  if (template.style === 'film') {
    const heading = cleanTitle ? cleanTitle.toUpperCase() : '';
    if (heading) {
      fitFontSize(ctx, heading, 52, 28, (s) => `700 ${s}px "Playfair Display", Georgia, serif`, maxTextW);
      ctx.fillStyle = '#E8B949';
      ctx.fillText(heading, cx, dateText ? cy - 16 : cy);
    }
    if (dateText) {
      ctx.fillStyle = '#B8A99A';
      ctx.font = '600 22px "IBM Plex Mono", monospace';
      ctx.fillText(`35MM  /  ${dateText}`, cx, heading ? cy + 36 : cy);
    }
    ctx.restore();
    return;
  }

  if (template.style === 'checker') {
    const plaqueBg = isInverted ? '#E8B949' : '#261D19';
    const plaqueInk = isInverted ? '#261D19' : '#F7F1E3';
    const plaqueW = Math.min(band.width - 110, 440);
    const plaqueH = 122;
    ctx.fillStyle = plaqueBg;
    drawRoundedRect(ctx, cx - plaqueW / 2, cy - plaqueH / 2, plaqueW, plaqueH, 12);
    ctx.fill();

    if (cleanTitle) {
      fitFontSize(ctx, cleanTitle, 52, 28, (s) => `italic 700 ${s}px "Playfair Display", Georgia, serif`, plaqueW - 44);
      ctx.fillStyle = plaqueInk;
      ctx.fillText(cleanTitle, cx, dateText ? cy - 14 : cy);
    }
    if (dateText) {
      ctx.fillStyle = plaqueInk;
      ctx.font = '600 20px "IBM Plex Mono", monospace';
      ctx.fillText(dateText, cx, cleanTitle ? cy + 32 : cy);
    }
    ctx.restore();
    return;
  }

  if (template.style === 'stripe') {
    const ribbonW = Math.min(band.width - 108, 460);
    const ribbonH = 126;
    ctx.fillStyle = '#F6EFE2';
    ctx.fillRect(cx - ribbonW / 2, cy - ribbonH / 2, ribbonW, ribbonH);
    ctx.strokeStyle = '#B84A39';
    ctx.lineWidth = 3;
    ctx.strokeRect(cx - ribbonW / 2, cy - ribbonH / 2, ribbonW, ribbonH);

    if (cleanTitle) {
      fitFontSize(ctx, cleanTitle, 80, 40, (s) => `${s}px "Great Vibes", "Playfair Display", Georgia, serif`, ribbonW - 36);
      ctx.fillStyle = '#8C2D20';
      ctx.fillText(cleanTitle, cx, dateText ? cy - 12 : cy);
    }
    if (dateText) {
      ctx.fillStyle = '#8C2D20';
      ctx.font = '600 20px "IBM Plex Mono", monospace';
      ctx.fillText(dateText, cx, cleanTitle ? cy + 38 : cy);
    }
    ctx.restore();
    return;
  }

  if (template.style === 'postcard') {
    if (cleanTitle) {
      fitFontSize(ctx, cleanTitle, 56, 30, (s) => `italic 700 ${s}px "Playfair Display", Georgia, serif`, maxTextW);
      ctx.fillStyle = '#2C221D';
      ctx.fillText(cleanTitle, cx, dateText ? cy - 22 : cy);
    }
    if (dateText) {
      const boxW = 176;
      const boxH = 40;
      const boxY = cleanTitle ? cy + 20 : cy - boxH / 2;
      ctx.strokeStyle = '#8C232A';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(cx - boxW / 2, boxY, boxW, boxH);
      ctx.fillStyle = '#8C232A';
      ctx.font = '600 20px "IBM Plex Mono", monospace';
      ctx.fillText(dateText, cx, boxY + boxH / 2 + 1);
    }
    ctx.restore();
    return;
  }

  if (template.style === 'zine') {
    const ruleW = Math.min(band.width - 116, 480);
    ctx.strokeStyle = '#141414';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(cx - ruleW / 2, cy - 58);
    ctx.lineTo(cx + ruleW / 2, cy - 58);
    ctx.stroke();

    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx - ruleW / 2, cy + 58);
    ctx.lineTo(cx + ruleW / 2, cy + 58);
    ctx.stroke();

    const heading = cleanTitle ? cleanTitle.toUpperCase() : '';
    if (heading) {
      fitFontSize(ctx, heading, 52, 28, (s) => `700 ${s}px "Playfair Display", Georgia, serif`, ruleW - 16);
      ctx.fillStyle = '#141414';
      ctx.fillText(heading, cx, dateText ? cy - 12 : cy);
    }
    if (dateText) {
      ctx.fillStyle = '#4A4845';
      ctx.font = '600 20px "IBM Plex Mono", monospace';
      ctx.fillText(`EDISI  ${dateText}`, cx, heading ? cy + 32 : cy);
    }
    ctx.restore();
    return;
  }

  if (template.style === 'coquette') {
    if (cleanTitle) {
      fitFontSize(ctx, cleanTitle, 82, 40, (s) => `${s}px "Great Vibes", "Playfair Display", Georgia, serif`, maxTextW);
      const measured = ctx.measureText(cleanTitle).width;
      const titleY = dateText ? cy - 16 : cy;
      ctx.fillStyle = '#8F2D52';
      ctx.fillText(cleanTitle, cx, titleY);

      const bowOffset = Math.min(band.width / 2 - 58, measured / 2 + 34);
      drawMiniBow(ctx, cx - bowOffset, titleY, 15, '#E482A2');
      drawMiniBow(ctx, cx + bowOffset, titleY, 15, '#E482A2');
    }
    if (dateText) {
      ctx.fillStyle = '#B84B70';
      ctx.font = '600 20px "IBM Plex Mono", monospace';
      ctx.fillText(dateText, cx, cleanTitle ? cy + 42 : cy);
    }
    ctx.restore();
    return;
  }

  if (template.style === 'denim') {
    const patchW = Math.min(band.width - 118, 430);
    const patchH = 116;
    ctx.fillStyle = '#8A5532';
    drawRoundedRect(ctx, cx - patchW / 2, cy - patchH / 2, patchW, patchH, 10);
    ctx.fill();
    ctx.save();
    ctx.strokeStyle = '#E8B857';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    drawRoundedRect(ctx, cx - patchW / 2 + 8, cy - patchH / 2 + 8, patchW - 16, patchH - 16, 6);
    ctx.stroke();
    ctx.restore();

    if (cleanTitle) {
      fitFontSize(ctx, cleanTitle.toUpperCase(), 44, 24, (s) => `700 ${s}px "Playfair Display", Georgia, serif`, patchW - 44);
      ctx.fillStyle = '#FAF3E6';
      ctx.fillText(cleanTitle.toUpperCase(), cx, dateText ? cy - 12 : cy);
    }
    if (dateText) {
      ctx.fillStyle = '#F5D594';
      ctx.font = '600 19px "IBM Plex Mono", monospace';
      ctx.fillText(`EST. ${dateText}`, cx, cleanTitle ? cy + 28 : cy);
    }
    ctx.restore();
    return;
  }

  if (template.style === 'y2k') {
    const pillW = Math.min(band.width - 110, 450);
    const pillH = 114;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    drawRoundedRect(ctx, cx - pillW / 2, cy - pillH / 2, pillW, pillH, 24);
    ctx.fill();
    ctx.strokeStyle = '#2A3548';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    if (cleanTitle) {
      fitFontSize(ctx, cleanTitle.toUpperCase(), 42, 24, (s) => `700 ${s}px "Inter", sans-serif`, pillW - 56);
      ctx.fillStyle = '#1C2536';
      ctx.fillText(cleanTitle.toUpperCase(), cx, dateText ? cy - 14 : cy);
    }
    if (dateText) {
      ctx.fillStyle = '#4B5C78';
      ctx.font = '600 20px "IBM Plex Mono", monospace';
      ctx.fillText(`CAM-2000 // ${dateText}`, cx, cleanTitle ? cy + 28 : cy);
    }
    ctx.restore();
    return;
  }

  if (template.style === 'sakura') {
    if (cleanTitle) {
      fitFontSize(ctx, cleanTitle, 58, 30, (s) => `italic 700 ${s}px "Playfair Display", Georgia, serif`, maxTextW);
      ctx.fillStyle = '#7A2840';
      ctx.fillText(cleanTitle, cx, dateText ? cy - 16 : cy);
    }
    if (dateText) {
      ctx.fillStyle = '#B55571';
      ctx.font = '500 20px "IBM Plex Mono", monospace';
      ctx.fillText(dateText, cx, cleanTitle ? cy + 36 : cy);
    }
    ctx.restore();
    return;
  }

  if (template.style === 'newspaper') {
    const ruleW = Math.min(band.width - 104, 480);
    ctx.strokeStyle = '#221F1B';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx - ruleW / 2, cy - 54);
    ctx.lineTo(cx + ruleW / 2, cy - 54);
    ctx.stroke();
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx - ruleW / 2, cy - 46);
    ctx.lineTo(cx + ruleW / 2, cy - 46);
    ctx.stroke();

    const heading = cleanTitle ? cleanTitle.toUpperCase() : 'THE BILIK TIMES';
    fitFontSize(ctx, heading, 48, 24, (s) => `700 ${s}px "Playfair Display", Georgia, serif`, ruleW - 12);
    ctx.fillStyle = '#221F1B';
    ctx.fillText(heading, cx, dateText ? cy - 4 : cy + 4);

    if (dateText) {
      ctx.fillStyle = '#575046';
      ctx.font = '600 18px "IBM Plex Mono", monospace';
      ctx.fillText(`VOL. 01  /  ${dateText}`, cx, cy + 40);
    }
    ctx.restore();
    return;
  }

  if (template.style === 'polaroid') {
    if (cleanTitle) {
      fitFontSize(ctx, cleanTitle, 80, 38, (s) => `${s}px "Great Vibes", "Playfair Display", Georgia, serif`, maxTextW);
      ctx.fillStyle = '#332E2A';
      ctx.fillText(cleanTitle, cx, dateText ? cy - 16 : cy);
    }
    if (dateText) {
      ctx.fillStyle = '#7A7268';
      ctx.font = '500 20px "IBM Plex Mono", monospace';
      ctx.fillText(dateText, cx, cleanTitle ? cy + 40 : cy);
    }
    ctx.restore();
    return;
  }

  if (template.style === 'midnight') {
    if (cleanTitle) {
      fitFontSize(ctx, cleanTitle, 56, 28, (s) => `italic 700 ${s}px "Playfair Display", Georgia, serif`, maxTextW);
      ctx.fillStyle = '#F2D27A';
      ctx.fillText(cleanTitle, cx, dateText ? cy - 16 : cy);
    }
    if (dateText) {
      ctx.fillStyle = '#B8C2DC';
      ctx.font = '500 20px "IBM Plex Mono", monospace';
      ctx.fillText(dateText, cx, cleanTitle ? cy + 36 : cy);
    }
    ctx.restore();
    return;
  }

  // Minimalis Galeri
  if (cleanTitle) {
    fitFontSize(ctx, cleanTitle, 58, 30, (s) => `700 ${s}px "Playfair Display", Georgia, serif`, maxTextW);
    ctx.fillStyle = '#1D1D1F';
    ctx.fillText(cleanTitle, cx, dateText ? cy - 16 : cy);
  }
  if (dateText) {
    ctx.fillStyle = '#6E6E73';
    ctx.font = '500 21px "IBM Plex Mono", monospace';
    ctx.fillText(dateText, cx, cleanTitle ? cy + 34 : cy);
  }

  ctx.restore();
}

export function drawTemplateOverlay(
  ctx: CanvasRenderingContext2D,
  layout: LayoutSpec,
  template: TemplateSpec,
  title: string,
  dateText: string | null,
): void {
  const cleanTitle = title.trim();

  ctx.save();

  if (template.style === 'film') {
    ctx.fillStyle = '#E8B949';
    ctx.font = '600 22px "IBM Plex Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    layout.slots.forEach((slot, idx) => {
      const code = String(idx + 1).padStart(2, '0') + 'A';
      ctx.fillText(code, slot.x + 2, slot.y - 6);
    });
  }

  for (const band of layout.titleBands) {
    drawBandTypography(ctx, band, layout, template, cleanTitle, dateText);
  }

  // Add subtle dashed cut guide on same-background double strips so 4R prints are easy to split.
  const sameBgDouble =
    layout.isDoubleStrip && template.style !== 'polka' && template.style !== 'checker';
  if (sameBgDouble) {
    const midX = layout.canvasWidth / 2;
    const isDarkBg =
      template.style === 'film' || template.style === 'denim' || template.style === 'midnight';
    ctx.strokeStyle = isDarkBg ? 'rgba(255, 255, 255, 0.22)' : '#BDB7AD';
    ctx.lineWidth = 2;
    ctx.setLineDash([12, 12]);
    ctx.beginPath();
    ctx.moveTo(midX, 0);
    ctx.lineTo(midX, layout.canvasHeight);
    ctx.stroke();
  }

  ctx.restore();
}
