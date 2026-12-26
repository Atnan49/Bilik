/**
 * Bespoke multi-layer Canvas 2D vector illustrations and physical framing shapes
 * for all 16 Bilik photobooth templates (300 DPI crisp, 100% synchronous, zero external assets).
 */

export function traceRoundedRect(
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

/** Concave ticket-stub corners (classic vintage cinema / bakery / transit pass cutout). */
export function traceTicketNotchRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  notch = 18,
): void {
  ctx.beginPath();
  ctx.moveTo(x + notch, y);
  ctx.lineTo(x + w - notch, y);
  ctx.arc(x + w, y, notch, Math.PI, Math.PI * 0.5, true);
  ctx.lineTo(x + w, y + h - notch);
  ctx.arc(x + w, y + h, notch, -Math.PI * 0.5, Math.PI, true);
  ctx.lineTo(x + notch, y + h);
  ctx.arc(x, y + h, notch, 0, -Math.PI * 0.5, true);
  ctx.lineTo(x, y + notch);
  ctx.arc(x, y, notch, Math.PI * 0.5, 0, true);
  ctx.closePath();
}

/** Postage-stamp serrated outer border drawn around a photo frame. */
export function drawStampBorder(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  paperColor: string,
  cutColor: string,
  pad = 13,
): void {
  ctx.save();
  ctx.shadowColor = 'rgba(42, 18, 22, 0.16)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = paperColor;
  ctx.fillRect(x - pad, y - pad, w + pad * 2, h + pad * 2);
  ctx.restore();

  // Punch semicircular postage perforations along all 4 edges
  const step = 18;
  const r = 4.6;
  ctx.save();
  ctx.fillStyle = cutColor;
  for (let px = x - pad + step / 2; px <= x + w + pad - step / 2; px += step) {
    ctx.beginPath();
    ctx.arc(px, y - pad, r, 0, Math.PI * 2);
    ctx.arc(px, y + h + pad, r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let py = y - pad + step / 2; py <= y + h + pad - step / 2; py += step) {
    ctx.beginPath();
    ctx.arc(x - pad, py, r, 0, Math.PI * 2);
    ctx.arc(x + w + pad, py, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawCircle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  color: string,
): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
}

export function drawHeart(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  fill: string,
  stroke?: string,
  angle = 0,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  if (angle !== 0) ctx.rotate(angle);
  ctx.beginPath();
  const topY = -size * 0.25;
  ctx.moveTo(0, size * 0.72);
  ctx.bezierCurveTo(-size * 1.15, size * 0.08, -size * 0.92, -size * 0.88, 0, topY);
  ctx.bezierCurveTo(size * 0.92, -size * 0.88, size * 1.15, size * 0.08, 0, size * 0.72);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = Math.max(1.6, size * 0.11);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawSparkleStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  fill: string,
  strokeColor?: string,
  angle = 0,
): void {
  const inner = outerR * 0.2;
  ctx.save();
  ctx.translate(cx, cy);
  if (angle !== 0) ctx.rotate(angle);
  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const a = (i * Math.PI) / 4;
    const r = i % 2 === 0 ? outerR : inner;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (strokeColor) {
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = Math.max(1.4, outerR * 0.08);
    ctx.stroke();
  }
  ctx.restore();
}

/** Layered silk satin coquette bow with cast shadow, curved loops, silk sheen & swallowtail tails. */
export function drawDetailedSatinBow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  fill: string,
  deep: string,
  angle = 0,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  if (angle !== 0) ctx.rotate(angle);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Soft cast shadow on paper
  ctx.save();
  ctx.shadowColor = 'rgba(92, 22, 48, 0.25)';
  ctx.shadowBlur = size * 0.45;
  ctx.shadowOffsetY = size * 0.16;

  // Flowing curved swallowtail ribbon tails
  for (const dir of [-1, 1] as const) {
    ctx.fillStyle = fill;
    ctx.strokeStyle = deep;
    ctx.lineWidth = Math.max(1.6, size * 0.07);
    ctx.beginPath();
    ctx.moveTo(dir * size * 0.08, size * 0.12);
    ctx.bezierCurveTo(
      dir * size * 0.48,
      size * 0.55,
      dir * size * 0.82,
      size * 0.92,
      dir * size * 0.96,
      size * 1.48,
    );
    ctx.lineTo(dir * size * 0.62, size * 1.24);
    ctx.lineTo(dir * size * 0.44, size * 1.56);
    ctx.bezierCurveTo(
      dir * size * 0.34,
      size * 1.02,
      dir * size * 0.16,
      size * 0.56,
      dir * size * 0.02,
      size * 0.22,
    );
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Sculpted pinched satin bow loops
  for (const dir of [-1, 1] as const) {
    ctx.fillStyle = fill;
    ctx.strokeStyle = deep;
    ctx.lineWidth = Math.max(1.8, size * 0.08);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(
      dir * size * 0.42,
      -size * 0.84,
      dir * size * 1.32,
      -size * 0.58,
      dir * size * 1.22,
      size * 0.08,
    );
    ctx.bezierCurveTo(
      dir * size * 1.14,
      size * 0.66,
      dir * size * 0.38,
      size * 0.52,
      0,
      size * 0.12,
    );
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner fold shadow & silk sheen
    ctx.fillStyle = 'rgba(255, 255, 255, 0.48)';
    ctx.beginPath();
    ctx.ellipse(dir * size * 0.68, -size * 0.16, size * 0.34, size * 0.11, dir * 0.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = deep;
    ctx.lineWidth = Math.max(1.2, size * 0.05);
    ctx.beginPath();
    ctx.moveTo(dir * size * 0.18, size * 0.04);
    ctx.quadraticCurveTo(dir * size * 0.52, -size * 0.04, dir * size * 0.72, size * 0.08);
    ctx.stroke();
  }
  ctx.restore();

  // Center knotted satin pillow + pearl dot
  ctx.fillStyle = fill;
  ctx.strokeStyle = deep;
  ctx.lineWidth = Math.max(1.6, size * 0.08);
  traceRoundedRect(ctx, -size * 0.24, -size * 0.24, size * 0.48, size * 0.48, size * 0.18);
  ctx.fill();
  ctx.stroke();
  drawCircle(ctx, -size * 0.05, -size * 0.05, size * 0.08, 'rgba(255, 255, 255, 0.72)');
  ctx.restore();
}

/** Glossy twin cherries with curved botanical stems & leaf. */
export function drawCherryCluster(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale = 1,
  angle = 0,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.scale(scale, scale);

  // Curved green stems
  ctx.strokeStyle = '#3B6E3C';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-13, 8);
  ctx.quadraticCurveTo(-8, -14, 4, -26);
  ctx.moveTo(15, 13);
  ctx.quadraticCurveTo(14, -8, 4, -26);
  ctx.stroke();

  // Cute leaf perched near stem top
  ctx.fillStyle = '#5B9A54';
  ctx.strokeStyle = '#2B532C';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(4, -24);
  ctx.quadraticCurveTo(22, -32, 26, -16);
  ctx.quadraticCurveTo(10, -14, 4, -24);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Twin glossy crimson cherries
  for (const [bx, by] of [
    [-14, 14],
    [14, 18],
  ] as const) {
    if (typeof ctx.createRadialGradient === 'function') {
      const g = ctx.createRadialGradient(bx - 4, by - 4, 2, bx, by, 14);
      g.addColorStop(0, '#FF5E7E');
      g.addColorStop(0.45, '#D1193E');
      g.addColorStop(1, '#7D0922');
      ctx.fillStyle = g;
    } else {
      ctx.fillStyle = '#D1193E';
    }
    ctx.beginPath();
    ctx.arc(bx, by, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#6E0A20';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    // Gloss highlight
    drawCircle(ctx, bx - 4.5, by - 4.5, 3.2, 'rgba(255, 255, 255, 0.78)');
  }
  ctx.restore();
}

/** Expressive organic two-lip lipstick kiss mark (great for couple & solo playful prints). */
export function drawLipstickKiss(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale = 1,
  angle = -0.22,
  color = '#C91D3A',
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.scale(scale, scale);
  ctx.fillStyle = color;

  // Upper lip with Cupid's bow
  ctx.beginPath();
  ctx.moveTo(-26, -1);
  ctx.bezierCurveTo(-18, -14, -7, -15, 0, -8);
  ctx.bezierCurveTo(7, -15, 18, -14, 26, -1);
  ctx.bezierCurveTo(14, -4, 6, -2, 0, -1);
  ctx.bezierCurveTo(-6, -2, -14, -4, -26, -1);
  ctx.closePath();
  ctx.fill();

  // Full curved lower lip
  ctx.beginPath();
  ctx.moveTo(-22, 3);
  ctx.bezierCurveTo(-10, 5, 10, 5, 22, 3);
  ctx.bezierCurveTo(16, 17, 6, 19, 0, 18);
  ctx.bezierCurveTo(-6, 19, -16, 17, -22, 3);
  ctx.closePath();
  ctx.fill();

  // Subtle lip texture crease highlights
  ctx.strokeStyle = 'rgba(255, 240, 244, 0.42)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-10, 8);
  ctx.lineTo(-11, 14);
  ctx.moveTo(0, 8);
  ctx.lineTo(0, 15);
  ctx.moveTo(10, 8);
  ctx.lineTo(11, 14);
  ctx.stroke();

  ctx.restore();
}

/** Embossed vintage melted crimson wax seal with tiny heart impression. */
export function drawWaxSeal(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r = 26,
  color = '#A61C2E',
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.shadowColor = 'rgba(54, 12, 18, 0.32)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 4;

  // Organic melted outer rim
  ctx.fillStyle = color;
  ctx.beginPath();
  const lobes = 14;
  for (let i = 0; i <= lobes; i += 1) {
    const a = (i / lobes) * Math.PI * 2;
    const rr = r * (0.94 + Math.sin(i * 2.7) * 0.08 + Math.cos(i * 4.1) * 0.05);
    const px = Math.cos(a) * rr;
    const py = Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();

  ctx.shadowColor = 'transparent';
  // Recessed inner wax disc + highlight rim
  ctx.strokeStyle = '#73101D';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 200, 208, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.78, Math.PI * 1.1, Math.PI * 1.75);
  ctx.stroke();

  drawHeart(ctx, 0, 1, r * 0.34, '#D95367', '#6E0E1A');
  ctx.restore();
}

/** Mini decorative postage stamp + wavy postal cancellation marks. */
export function drawMiniPostageStamp(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  accent: string,
  angle = 0.06,
): void {
  ctx.save();
  ctx.translate(x + w / 2, y + h / 2);
  ctx.rotate(angle);
  ctx.fillStyle = '#FFFDF8';
  ctx.strokeStyle = '#C9BDAE';
  ctx.lineWidth = 1.5;
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.strokeRect(-w / 2, -h / 2, w, h);

  // Inner colored artwork block
  ctx.fillStyle = accent;
  ctx.fillRect(-w / 2 + 6, -h / 2 + 6, w - 12, h - 12);
  drawHeart(ctx, 0, -2, Math.min(w, h) * 0.22, '#FFFDF8');
  ctx.fillStyle = '#FFFDF8';
  ctx.font = '700 10px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('4R POST', 0, h * 0.27);

  // Wavy black cancellation ink lines crossing stamp corner
  ctx.strokeStyle = 'rgba(32, 26, 24, 0.55)';
  ctx.lineWidth = 1.6;
  for (let row = -1; row <= 1; row += 1) {
    ctx.beginPath();
    ctx.moveTo(-w * 0.85, row * 7);
    ctx.quadraticCurveTo(-w * 0.55, row * 7 - 5, -w * 0.25, row * 7);
    ctx.quadraticCurveTo(w * 0.05, row * 7 + 5, w * 0.28, row * 7);
    ctx.stroke();
  }
  ctx.restore();
}

/** Pressed botanical flower (daisy or blossom) + leaves overlapping corners naturally. */
export function drawPressedFlower(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  petalColor: string,
  centerColor: string,
  petalCount = 6,
  angle = 0,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.shadowColor = 'rgba(42, 34, 24, 0.16)';
  ctx.shadowBlur = 6;
  ctx.shadowOffsetY = 2;

  for (let i = 0; i < petalCount; i += 1) {
    ctx.save();
    ctx.rotate((i * Math.PI * 2) / petalCount);
    ctx.fillStyle = petalColor;
    ctx.beginPath();
    ctx.ellipse(0, -radius * 0.56, radius * 0.32, radius * 0.54, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(120, 96, 84, 0.22)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }

  ctx.shadowColor = 'transparent';
  drawCircle(ctx, 0, 0, radius * 0.28, centerColor);
  drawCircle(ctx, -radius * 0.06, -radius * 0.06, radius * 0.1, 'rgba(255, 255, 255, 0.5)');
  ctx.restore();
}

export function drawBotanicalLeafSprig(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  length: number,
  angle: number,
  leafColor = '#6B8E67',
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.strokeStyle = '#4B6B48';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(length * 0.5, -length * 0.12, length, 0);
  ctx.stroke();

  const pairs = 4;
  for (let i = 1; i <= pairs; i += 1) {
    const t = i / (pairs + 0.5);
    const lx = length * t;
    const lSize = (1 - t * 0.35) * 14;
    for (const side of [-1, 1] as const) {
      ctx.save();
      ctx.translate(lx, -length * 0.04);
      ctx.rotate(side * 0.72);
      ctx.fillStyle = leafColor;
      ctx.beginPath();
      ctx.ellipse(lSize * 0.7, 0, lSize, lSize * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
  ctx.restore();
}

/** Translucent jagged-edge washi tape with printed pattern. */
export function drawWashiTape(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
  angle: number,
  fill: string,
  patternColor: string,
  motif: 'stripe' | 'dots' = 'stripe',
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.globalAlpha = 0.86;

  const hw = w / 2;
  const hh = h / 2;
  const teeth = 5;
  const stepY = h / teeth;

  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(-hw, -hh);
  ctx.lineTo(hw, -hh);
  for (let i = 0; i < teeth; i += 1) {
    ctx.lineTo(hw - 6, -hh + (i + 0.5) * stepY);
    ctx.lineTo(hw, -hh + (i + 1) * stepY);
  }
  ctx.lineTo(-hw, hh);
  for (let i = teeth - 1; i >= 0; i -= 1) {
    ctx.lineTo(-hw + 6, -hh + (i + 0.5) * stepY);
    ctx.lineTo(-hw, -hh + i * stepY);
  }
  ctx.closePath();
  ctx.fill();

  if (motif === 'stripe') {
    ctx.strokeStyle = patternColor;
    ctx.lineWidth = 3;
    for (let sx = -hw + 12; sx < hw - 8; sx += 14) {
      ctx.beginPath();
      ctx.moveTo(sx, -hh + 3);
      ctx.lineTo(sx - 8, hh - 3);
      ctx.stroke();
    }
  } else {
    for (let sx = -hw + 14; sx < hw - 10; sx += 16) {
      drawCircle(ctx, sx, 0, 3.2, patternColor);
    }
  }
  ctx.restore();
}

/** Realistic bent silver metal paperclip gripping a photo edge. */
export function drawPaperclip(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  angle = -0.18,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.shadowColor = 'rgba(20, 18, 16, 0.28)';
  ctx.shadowBlur = 5;
  ctx.shadowOffsetY = 3;
  ctx.strokeStyle = '#8C949E';
  ctx.lineWidth = 4.2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.beginPath();
  ctx.moveTo(-8, 16);
  ctx.lineTo(-8, -16);
  ctx.arc(0, -16, 8, Math.PI, 0, false);
  ctx.lineTo(8, 22);
  ctx.arc(2, 22, 6, 0, Math.PI, false);
  ctx.lineTo(-4, -8);
  ctx.stroke();

  // Metallic highlight edge
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = '#E6ECF2';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();
}

/** Liquid chrome Y2K butterfly with metallic shading & sharp symmetrical wings. */
export function drawChromeButterfly(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale = 1,
  angle = -0.15,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.scale(scale, scale);

  const grad = ctx.createLinearGradient(-28, -22, 28, 22);
  grad.addColorStop(0, '#FFFFFF');
  grad.addColorStop(0.28, '#93B6FF');
  grad.addColorStop(0.55, '#F9FAFF');
  grad.addColorStop(0.8, '#FF7CD0');
  grad.addColorStop(1, '#5D6EA8');

  ctx.fillStyle = grad;
  ctx.strokeStyle = '#2B355C';
  ctx.lineWidth = 2;

  for (const dir of [-1, 1] as const) {
    // Upper pointed wing
    ctx.beginPath();
    ctx.moveTo(0, -2);
    ctx.bezierCurveTo(dir * 12, -26, dir * 38, -22, dir * 32, -2);
    ctx.bezierCurveTo(dir * 26, 8, dir * 10, 6, 0, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Lower curved wing
    ctx.beginPath();
    ctx.moveTo(0, 2);
    ctx.bezierCurveTo(dir * 18, 4, dir * 26, 18, dir * 14, 24);
    ctx.bezierCurveTo(dir * 6, 26, dir * 2, 14, 0, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Metallic body + antennae
  ctx.fillStyle = '#2B355C';
  ctx.beginPath();
  ctx.ellipse(0, 2, 2.6, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-1, -10);
  ctx.quadraticCurveTo(-7, -20, -11, -18);
  ctx.moveTo(1, -10);
  ctx.quadraticCurveTo(7, -20, 11, -18);
  ctx.stroke();
  ctx.restore();
}

/** Crisp 8-bit pixel heart or star for Pixel OS 98. */
export function drawPixelIcon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  px: number,
  kind: 'heart' | 'star',
  fill: string,
): void {
  const bitmap =
    kind === 'heart'
      ? ['0110110', '1111111', '1111111', '0111110', '0011100', '0001000']
      : ['0001000', '0011100', '1111111', '0111110', '0110110', '1100011'];
  ctx.save();
  ctx.fillStyle = fill;
  for (let r = 0; r < bitmap.length; r += 1) {
    const row = bitmap[r]!;
    for (let c = 0; c < row.length; c += 1) {
      if (row[c] === '1') {
        ctx.fillRect(x + c * px, y + r * px, px, px);
      }
    }
  }
  ctx.restore();
}

export function drawRetroWindowBtn(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  symbol: '_' | 'sq' | 'x',
): void {
  ctx.fillStyle = '#C8CCD0';
  ctx.fillRect(x, y, size, size);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(x, y, size, 2);
  ctx.fillRect(x, y, 2, size);
  ctx.fillStyle = '#404448';
  ctx.fillRect(x, y + size - 2, size, 2);
  ctx.fillRect(x + size - 2, y, 2, size);

  ctx.strokeStyle = '#111111';
  ctx.lineWidth = 2;
  if (symbol === '_') {
    ctx.beginPath();
    ctx.moveTo(x + 4, y + size - 5);
    ctx.lineTo(x + size - 4, y + size - 5);
    ctx.stroke();
  } else if (symbol === 'sq') {
    ctx.strokeRect(x + 4, y + 4, size - 8, size - 8);
  } else {
    ctx.beginPath();
    ctx.moveTo(x + 4, y + 4);
    ctx.lineTo(x + size - 4, y + size - 4);
    ctx.moveTo(x + size - 4, y + 4);
    ctx.lineTo(x + 4, y + size - 4);
    ctx.stroke();
  }
}

/** Faceted mirror disco ball with spherical shading, sparkling mirror tiles & light flares. */
export function drawDiscoBall(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
): void {
  ctx.save();
  ctx.translate(cx, cy);

  // Hanging wire
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -r - 40);
  ctx.lineTo(0, -r);
  ctx.stroke();

  // Base metallic sphere
  if (typeof ctx.createRadialGradient === 'function') {
    const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
    grad.addColorStop(0, '#FFFFFF');
    grad.addColorStop(0.35, '#CBD8F0');
    grad.addColorStop(0.75, '#596991');
    grad.addColorStop(1, '#1E2440');
    ctx.fillStyle = grad;
  } else {
    ctx.fillStyle = '#B8C4DD';
  }
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  // Clip inside sphere & draw curved facet mirror grid
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r - 1, 0, Math.PI * 2);
  if (typeof ctx.clip === 'function') ctx.clip();

  const facetColors = ['#FFFFFF', '#FF9EE2', '#9AE8FF', '#FFE694', '#D6E0F5', '#7686B0'];
  const rows = 8;
  const cols = 10;
  for (let row = 0; row < rows; row += 1) {
    const ty = -r + (row / rows) * (r * 2);
    const th = (r * 2) / rows;
    for (let col = 0; col < cols; col += 1) {
      const tx = -r + (col / cols) * (r * 2);
      const tw = (r * 2) / cols;
      const hash = (row * 7 + col * 13) % facetColors.length;
      ctx.fillStyle = facetColors[hash]!;
      ctx.globalAlpha = 0.25 + ((row + col) % 3) * 0.22;
      ctx.fillRect(tx + 1, ty + 1, tw - 2, th - 2);
    }
  }

  ctx.globalAlpha = 0.42;
  ctx.strokeStyle = '#181E38';
  ctx.lineWidth = 1.2;
  for (let i = 1; i < rows; i += 1) {
    const yy = -r + (i / rows) * r * 2;
    ctx.beginPath();
    ctx.moveTo(-r, yy);
    ctx.lineTo(r, yy);
    ctx.stroke();
  }
  for (let i = -3; i <= 3; i += 1) {
    ctx.beginPath();
    ctx.ellipse(0, 0, Math.abs(i) * (r * 0.28) + 2, r, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // Bright mirror glint flares
  drawSparkleStar(ctx, -r * 0.42, -r * 0.36, r * 0.36, '#FFFFFF');
  drawSparkleStar(ctx, r * 0.48, r * 0.2, r * 0.24, '#FFE694');
  ctx.restore();
}

/** Realistic stitched embroidered denim cloth patch. */
export function drawEmbroideredPatch(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  kind: 'heart' | 'star' | 'bolt',
  angle = -0.12,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.shadowColor = 'rgba(8, 14, 28, 0.42)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 3;

  if (kind === 'heart') {
    drawHeart(ctx, 0, 0, 24, '#D92B3A', '#FFF6E5');
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = '#8F1622';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 3]);
    drawHeart(ctx, 0, 0, 17, 'transparent', '#FFD77A');
    ctx.setLineDash([]);
  } else if (kind === 'star') {
    ctx.beginPath();
    for (let i = 0; i < 10; i += 1) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rr = i % 2 === 0 ? 25 : 11;
      if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fillStyle = '#F2B84B';
    ctx.fill();
    ctx.strokeStyle = '#FFF6E5';
    ctx.lineWidth = 3;
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(4, -24);
    ctx.lineTo(-14, 2);
    ctx.lineTo(-2, 2);
    ctx.lineTo(-8, 24);
    ctx.lineTo(14, -4);
    ctx.lineTo(2, -4);
    ctx.closePath();
    ctx.fillStyle = '#FF5C39';
    ctx.fill();
    ctx.strokeStyle = '#FFF6E5';
    ctx.lineWidth = 2.6;
    ctx.stroke();
  }
  ctx.restore();
}

export function drawCopperRivet(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
): void {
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

export function drawComicBurst(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  label: string,
  fill = '#E52521',
  textColor = '#FFFDF5',
  angle = -0.14,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);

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

  traceBurst(5, 6);
  ctx.fillStyle = '#141414';
  ctx.fill();

  traceBurst(0, 0);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = '#141414';
  ctx.lineWidth = 3.5;
  ctx.stroke();

  ctx.fillStyle = textColor;
  ctx.font = '800 20px "Syne", "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 0, 1);
  ctx.restore();
}

/** Circular rubber ink stamp (for Sweet Bakery & Tokyo Ticket). */
export function drawCircularInkStamp(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  topText: string,
  bottomText: string,
  color: string,
  angle = -0.18,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.globalAlpha = 0.82;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 1.4;
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  ctx.arc(0, 0, r - 6, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = color;
  ctx.font = '700 11px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(topText, 0, -7);
  ctx.fillRect(-r * 0.62, 0, r * 1.24, 1.4);
  ctx.fillText(bottomText, 0, 9);
  ctx.restore();
}

/** Cute bakery croissant / pastry badge illustration. */
export function drawPastryIcon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale = 1,
  angle = 0.12,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.scale(scale, scale);

  // Golden-baked croissant crescent with 3 layered pastry ridges
  ctx.fillStyle = '#E5A14B';
  ctx.strokeStyle = '#6E3B16';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-24, 6);
  ctx.bezierCurveTo(-18, -14, 18, -14, 24, 6);
  ctx.bezierCurveTo(14, 12, -14, 12, -24, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Center golden ridge
  ctx.fillStyle = '#F2BA68';
  ctx.beginPath();
  ctx.ellipse(0, -1, 10, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Highlight glaze
  ctx.strokeStyle = 'rgba(255, 248, 232, 0.72)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, -2, 6, Math.PI * 1.15, Math.PI * 1.85);
  ctx.stroke();
  ctx.restore();
}

/** Celestial sunburst engraving + 5-phase lunar sequence for Celestial Tarot. */
export function drawCelestialSunburst(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  gold = '#F3CF7A',
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = gold;
  ctx.fillStyle = gold;

  const rays = 16;
  for (let i = 0; i < rays; i += 1) {
    const a = (i * Math.PI * 2) / rays;
    const len = i % 2 === 0 ? r : r * 0.62;
    ctx.lineWidth = i % 2 === 0 ? 1.8 : 1.1;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * (r * 0.34), Math.sin(a) * (r * 0.34));
    ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
    ctx.stroke();
  }
  drawCircle(ctx, 0, 0, r * 0.28, gold);
  drawCircle(ctx, 0, 0, r * 0.16, '#0E142C');
  ctx.restore();
}

export function drawCrescentMoon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  moonColor: string,
  cutColor: string,
  flip = false,
): void {
  drawCircle(ctx, cx, cy, r, moonColor);
  drawCircle(ctx, cx + (flip ? -r * 0.42 : r * 0.42), cy - r * 0.1, r * 0.84, cutColor);
}

export function drawBarcode(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  color: string,
  caption?: string,
): void {
  const pattern = [
    2, 1, 1, 2, 3, 1, 2, 1, 1, 3, 1, 2, 1, 1, 2, 2, 1, 3, 1, 1, 2, 1, 2, 1, 3, 1, 2, 1, 1, 2,
  ];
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
  if (caption) {
    ctx.font = '600 11px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(caption, x + width / 2, y + height + 3);
  }
}

export function drawZaggedReceiptEdge(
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
      ctx.lineTo((cx + nextX) / 2, 2);
      ctx.lineTo(nextX, toothH);
    }
    ctx.closePath();
  } else {
    ctx.moveTo(x, yEdge);
    ctx.lineTo(x + width, yEdge);
    ctx.lineTo(x + width, yEdge - toothH);
    for (let cx = x + width; cx > x; cx -= toothW) {
      const nextX = Math.max(x, cx - toothW);
      ctx.lineTo((cx + nextX) / 2, yEdge - 2);
      ctx.lineTo(nextX, yEdge - toothH);
    }
    ctx.closePath();
  }
  ctx.fill();
}

/** Crisp classic 8-bit pixel mouse pointer arrow for Pixel OS 98. */
export function drawPixelCursor(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  px = 3,
): void {
  const rows = [
    '10000000',
    '11000000',
    '12100000',
    '12210000',
    '12221000',
    '12222100',
    '12222210',
    '12221111',
    '12121000',
    '11012100',
    '00001100',
  ];
  ctx.save();
  for (let r = 0; r < rows.length; r += 1) {
    const row = rows[r]!;
    for (let c = 0; c < row.length; c += 1) {
      const ch = row[c];
      if (ch === '1') {
        ctx.fillStyle = '#141414';
        ctx.fillRect(x + c * px, y + r * px, px, px);
      } else if (ch === '2') {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(x + c * px, y + r * px, px, px);
      }
    }
  }
  ctx.restore();
}

/** Scalloped collector's seal badge (magazine "SPECIAL ISSUE" or playful sticker stamp). */
export function drawScallopBadge(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  fill: string,
  textColor: string,
  topText: string,
  bottomText: string,
  angle = 0.14,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  const bumps = 18;
  ctx.beginPath();
  for (let i = 0; i < bumps * 2; i += 1) {
    const rad = i % 2 === 0 ? r : r * 0.87;
    const a = (i * Math.PI) / bumps;
    const px = Math.cos(a) * rad;
    const py = Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.75, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = textColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `800 ${Math.round(r * 0.25)}px "IBM Plex Mono", monospace`;
  ctx.fillText(topText, 0, -r * 0.16);
  ctx.fillText(bottomText, 0, r * 0.18);
  ctx.restore();
}

/** 5-phase lunar sequence bar for Celestial Tarot header/footer rails. */
export function drawLunarPhasesRow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  gold: string,
  cut: string,
): void {
  const step = r * 3.1;
  ctx.save();
  // Thin gold connecting hairline
  ctx.strokeStyle = 'rgba(243, 207, 122, 0.42)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(cx - step * 2.5, cy);
  ctx.lineTo(cx + step * 2.5, cy);
  ctx.stroke();

  // Waxing crescent
  drawCrescentMoon(ctx, cx - step * 2, cy, r, gold, cut, false);
  // First quarter (left dark, right gold)
  drawCircle(ctx, cx - step, cy, r, gold);
  ctx.fillStyle = cut;
  ctx.beginPath();
  ctx.arc(cx - step, cy, r + 0.5, Math.PI * 0.5, Math.PI * 1.5);
  ctx.fill();
  // Full moon
  drawCircle(ctx, cx, cy, r * 1.08, gold);
  // Last quarter (right dark, left gold)
  drawCircle(ctx, cx + step, cy, r, gold);
  ctx.fillStyle = cut;
  ctx.beginPath();
  ctx.arc(cx + step, cy, r + 0.5, -Math.PI * 0.5, Math.PI * 0.5);
  ctx.fill();
  // Waning crescent
  drawCrescentMoon(ctx, cx + step * 2, cy, r, gold, cut, true);
  ctx.restore();
}
