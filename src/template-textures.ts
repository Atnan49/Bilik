/**
 * Cached procedural surface textures (paper fibers, halftone screens, woven fabric,
 * film grain, metallic foil) so 300 DPI prints look tactile without static PNG bloat.
 */

const tileCache = new Map<string, HTMLCanvasElement>();

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function getOrCreateTile(
  key: string,
  width: number,
  height: number,
  painter: (tctx: CanvasRenderingContext2D, w: number, h: number) => void,
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const existing = tileCache.get(key);
  if (existing) return existing;

  const tile = document.createElement('canvas');
  tile.width = width;
  tile.height = height;
  const tctx = tile.getContext('2d');
  if (!tctx) return null;

  painter(tctx, width, height);
  tileCache.set(key, tile);
  return tile;
}

function fillWithPattern(
  ctx: CanvasRenderingContext2D,
  tile: HTMLCanvasElement | null,
  x: number,
  y: number,
  w: number,
  h: number,
  alpha = 1,
): void {
  if (!tile || typeof ctx.createPattern !== 'function') return;
  const pattern = ctx.createPattern(tile, 'repeat');
  if (!pattern) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = pattern;
  ctx.fillRect(x, y, w, h);
  ctx.restore();
}

export type PaperGrainVariant = 'warm' | 'kraft' | 'dark' | 'newsprint' | 'pastel';

export function applyPaperGrain(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  variant: PaperGrainVariant,
  alpha = 0.85,
): void {
  if (typeof ctx.createPattern !== 'function') return;
  const tile = getOrCreateTile(`grain:${variant}`, 128, 128, (tctx, tw, th) => {
    const rand = seededRand(variant.charCodeAt(0) * 997 + variant.length * 31);
    const isDark = variant === 'dark';
    const speckleDark = isDark ? 'rgba(255, 245, 228, 0.08)' : 'rgba(62, 46, 32, 0.065)';
    const speckleLight = isDark ? 'rgba(0, 0, 0, 0.14)' : 'rgba(255, 255, 255, 0.16)';
    const fiber =
      variant === 'kraft'
        ? 'rgba(104, 68, 34, 0.12)'
        : variant === 'newsprint'
          ? 'rgba(30, 30, 34, 0.08)'
          : isDark
            ? 'rgba(255, 232, 198, 0.06)'
            : 'rgba(130, 108, 84, 0.075)';

    for (let i = 0; i < 420; i += 1) {
      const px = rand() * tw;
      const py = rand() * th;
      const sz = rand() < 0.75 ? 1.2 : 2.1;
      tctx.fillStyle = rand() < 0.55 ? speckleDark : speckleLight;
      tctx.fillRect(px, py, sz, sz);
    }

    tctx.strokeStyle = fiber;
    tctx.lineWidth = 0.9;
    for (let i = 0; i < 28; i += 1) {
      const sx = rand() * tw;
      const sy = rand() * th;
      const len = 5 + rand() * 14;
      const ang = rand() * Math.PI * 2;
      tctx.beginPath();
      tctx.moveTo(sx, sy);
      tctx.lineTo(sx + Math.cos(ang) * len, sy + Math.sin(ang) * len);
      tctx.stroke();
    }
  });

  fillWithPattern(ctx, tile, x, y, w, h, alpha);
}

export function applyWovenGingham(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  base: string,
  stripeColor: string,
  crossColor: string,
  cellSize = 44,
): void {
  ctx.save();
  ctx.fillStyle = base;
  ctx.fillRect(x, y, w, h);

  if (typeof ctx.createPattern !== 'function') {
    ctx.restore();
    return;
  }

  const key = `gingham:${base}:${stripeColor}:${crossColor}:${cellSize}`;
  const tile = getOrCreateTile(key, cellSize * 2, cellSize * 2, (tctx, tw, th) => {
    tctx.fillStyle = base;
    tctx.fillRect(0, 0, tw, th);

    tctx.fillStyle = stripeColor;
    tctx.fillRect(0, 0, cellSize, th);
    tctx.fillRect(0, 0, tw, cellSize);

    // Deeper woven thread intersection at overlapping squares
    tctx.fillStyle = crossColor;
    tctx.fillRect(0, 0, cellSize, cellSize);

    // Fine diagonal woven cotton threads
    tctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
    tctx.lineWidth = 1;
    for (let d = -th; d < tw + th; d += 6) {
      tctx.beginPath();
      tctx.moveTo(d, 0);
      tctx.lineTo(d + th, th);
      tctx.stroke();
    }
  });

  fillWithPattern(ctx, tile, x, y, w, h, 1);
  ctx.restore();
}

export function applyDenimTexture(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  const tile =
    typeof ctx.createPattern === 'function'
      ? getOrCreateTile('denim-twill-v2', 48, 48, (tctx, tw, th) => {
          tctx.fillStyle = '#203756';
          tctx.fillRect(0, 0, tw, th);

          // Diagonal indigo twill ridges
          for (let d = -th; d < tw + th; d += 6) {
            tctx.strokeStyle =
              d % 12 === 0 ? 'rgba(130, 174, 224, 0.14)' : 'rgba(10, 20, 38, 0.22)';
            tctx.lineWidth = 2.4;
            tctx.beginPath();
            tctx.moveTo(d, 0);
            tctx.lineTo(d - th, th);
            tctx.stroke();
          }

          // Subtle slub weft threads
          const rand = seededRand(4207);
          for (let i = 0; i < 60; i += 1) {
            tctx.fillStyle = rand() > 0.5 ? 'rgba(220, 234, 252, 0.08)' : 'rgba(8, 16, 30, 0.12)';
            tctx.fillRect(rand() * tw, rand() * th, 4 + rand() * 8, 1);
          }
        })
      : null;

  ctx.save();
  ctx.fillStyle = '#203756';
  ctx.fillRect(x, y, w, h);
  fillWithPattern(ctx, tile, x, y, w, h, 1);

  // Subtle washed indigo center fade like real worn denim
  if (typeof ctx.createRadialGradient === 'function') {
    const wash = ctx.createRadialGradient(
      x + w * 0.5,
      y + h * 0.45,
      w * 0.1,
      x + w * 0.5,
      y + h * 0.5,
      h * 0.65,
    );
    wash.addColorStop(0, 'rgba(148, 190, 240, 0.16)');
    wash.addColorStop(0.6, 'rgba(32, 55, 86, 0)');
    wash.addColorStop(1, 'rgba(8, 14, 28, 0.34)');
    ctx.fillStyle = wash;
    ctx.fillRect(x, y, w, h);
  }
  ctx.restore();
}

export function applyHalftoneOverlay(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  step = 14,
  radius = 2.8,
  alpha = 0.55,
): void {
  if (typeof ctx.createPattern !== 'function') return;
  const key = `halftone:${color}:${step}:${radius}`;
  const tile = getOrCreateTile(key, step * 2, step * 2, (tctx) => {
    tctx.fillStyle = color;
    const pts: readonly [number, number][] = [
      [step * 0.5, step * 0.5],
      [step * 1.5, step * 0.5],
      [step, step * 1.5],
      [0, step * 1.5],
      [step * 2, step * 1.5],
    ];
    for (const [px, py] of pts) {
      tctx.beginPath();
      tctx.arc(px, py, radius, 0, Math.PI * 2);
      tctx.fill();
    }
  });

  fillWithPattern(ctx, tile, x, y, w, h, alpha);
}

export function applyMetallicFoil(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  ctx.save();
  // Rich liquid-silver + cool pearl + baby pink/ice blue Y2K foil base (high contrast metallic sheen)
  const base = ctx.createLinearGradient(x, y, x + w, y + h);
  base.addColorStop(0, '#DCE4F8');
  base.addColorStop(0.22, '#F7D8F2');
  base.addColorStop(0.45, '#C4E5FF');
  base.addColorStop(0.68, '#F0ECFF');
  base.addColorStop(0.86, '#FFD2EB');
  base.addColorStop(1, '#BDD6FF');
  ctx.fillStyle = base;
  ctx.fillRect(x, y, w, h);

  // Diagonal holographic foil specular light bands
  const sheen = ctx.createLinearGradient(x, y + h * 0.15, x + w, y + h * 0.85);
  sheen.addColorStop(0, 'rgba(255, 255, 255, 0)');
  sheen.addColorStop(0.28, 'rgba(255, 255, 255, 0.52)');
  sheen.addColorStop(0.36, 'rgba(130, 178, 255, 0.28)');
  sheen.addColorStop(0.62, 'rgba(255, 118, 202, 0.22)');
  sheen.addColorStop(0.7, 'rgba(255, 255, 255, 0.56)');
  sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(x, y, w, h);

  // Micro metallic shimmer sparkle dots
  if (typeof ctx.createPattern === 'function') {
    const tile = getOrCreateTile('foil-sparkle', 120, 120, (tctx, tw, th) => {
      const rand = seededRand(2002);
      for (let i = 0; i < 90; i += 1) {
        const sx = rand() * tw;
        const sy = rand() * th;
        const r = rand() < 0.8 ? 0.9 : 1.7;
        tctx.fillStyle = rand() < 0.65 ? 'rgba(255,255,255,0.65)' : 'rgba(104,132,216,0.28)';
        tctx.beginPath();
        tctx.arc(sx, sy, r, 0, Math.PI * 2);
        tctx.fill();
      }
    });
    fillWithPattern(ctx, tile, x, y, w, h, 0.8);
  }
  ctx.restore();
}

export function drawFilmHalationOverlay(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  if (typeof ctx.createRadialGradient !== 'function') return;
  ctx.save();
  const leaks: readonly [number, number, number, string, string][] = [
    [x + w - 8, y + h * 0.24, w * 0.62, 'rgba(255, 72, 24, 0.34)', 'rgba(255, 152, 42, 0.14)'],
    [x + 10, y + h * 0.72, w * 0.46, 'rgba(255, 96, 36, 0.24)', 'rgba(255, 184, 72, 0.08)'],
  ];
  for (const [lx, ly, lr, c0, c1] of leaks) {
    const grad = ctx.createRadialGradient(lx, ly, 8, lx, ly, lr);
    grad.addColorStop(0, c0);
    grad.addColorStop(0.45, c1);
    grad.addColorStop(1, 'rgba(255, 120, 40, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w, h);
  }
  ctx.restore();
}
