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
];

export function getTemplate(id: TemplateId): TemplateSpec {
  const found = TEMPLATES.find((item) => item.id === id);
  return found ?? TEMPLATES[0]!;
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

      const inset = layout.id === 'grid-2x2' ? 28 : 26;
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

    ctx.fillStyle = '#FAF9F6';
    ctx.fillRect(col.x, 0, col.width, h);
  }

  // Draw crisp photo slot borders underneath photos where template calls for mats.
  for (const slot of layout.slots) {
    if (template.style === 'checker' || template.style === 'postcard') {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(slot.x - 6, slot.y - 6, slot.width + 12, slot.height + 12);
    } else if (template.style === 'stripe') {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(slot.x - 8, slot.y - 8, slot.width + 16, slot.height + 16);
    } else if (template.style === 'zine') {
      ctx.fillStyle = '#141414';
      ctx.fillRect(slot.x - 5, slot.y - 5, slot.width + 10, slot.height + 10);
    } else if (template.style === 'film') {
      ctx.fillStyle = '#2B2623';
      ctx.fillRect(slot.x - 3, slot.y - 3, slot.width + 6, slot.height + 6);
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
    ctx.strokeStyle = template.style === 'film' ? '#3D3733' : '#BDB7AD';
    ctx.lineWidth = 2;
    ctx.setLineDash([12, 12]);
    ctx.beginPath();
    ctx.moveTo(midX, 0);
    ctx.lineTo(midX, layout.canvasHeight);
    ctx.stroke();
  }

  ctx.restore();
}
