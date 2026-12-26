import { applyPixelFilter, getFilterVignetteAlpha } from './filters';
import { computeCoverCrop, getLayout } from './layouts';
import { drawStickers } from './stickers';
import { applySlotClip, drawTemplateBackground, drawTemplateOverlay, getTemplate } from './templates';
import type { FilterId, LayoutId, LayoutSpec, PhotoSlot, StickerItem, TemplateId } from './types';

export interface RenderStripOptions {
  readonly layoutId: LayoutId;
  readonly templateId: TemplateId;
  readonly filterId: FilterId;
  readonly slots: readonly (PhotoSlot | null)[];
  readonly title: string;
  readonly dateText: string | null;
  readonly showCutGuide?: boolean;
  readonly stickers?: readonly StickerItem[];
  readonly selectedStickerId?: string | null;
  readonly mirrorStickersOnTwin?: boolean;
  readonly includeSelection?: boolean;
  /** Optional per-slot filtered bitmap cache so swiping through 16 templates never repeats pixel loops. */
  readonly filteredSlotCache?: Map<string, HTMLCanvasElement>;
}

type BaseStripOptions = Omit<
  RenderStripOptions,
  'stickers' | 'selectedStickerId' | 'mirrorStickersOnTwin' | 'includeSelection'
>;

function drawSlotPhoto(
  ctx: CanvasRenderingContext2D,
  slotPhoto: PhotoSlot,
  dstX: number,
  dstY: number,
  dstW: number,
  dstH: number,
  filterId: FilterId,
  cache?: Map<string, HTMLCanvasElement>,
): void {
  const { source, width, height } = slotPhoto.image;
  const panX = slotPhoto.cropX ?? 0;
  const panY = slotPhoto.cropY ?? 0;
  const crop = computeCoverCrop(width, height, dstW, dstH, panX, panY);

  if (filterId === 'original') {
    ctx.drawImage(source, crop.sx, crop.sy, crop.sw, crop.sh, dstX, dstY, dstW, dstH);
    return;
  }

  const cacheKey = `${slotPhoto.id}|${filterId}|${dstW}x${dstH}|${panX.toFixed(2)},${panY.toFixed(2)}`;
  const cached = cache?.get(cacheKey);
  if (cached) {
    ctx.drawImage(cached, dstX, dstY, dstW, dstH);
    return;
  }

  const scratch = document.createElement('canvas');
  scratch.width = dstW;
  scratch.height = dstH;
  const sctx = scratch.getContext('2d', { willReadFrequently: true });
  if (!sctx) {
    ctx.drawImage(source, crop.sx, crop.sy, crop.sw, crop.sh, dstX, dstY, dstW, dstH);
    return;
  }

  sctx.drawImage(source, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, dstW, dstH);
  const imgData = sctx.getImageData(0, 0, dstW, dstH);
  applyPixelFilter(imgData.data, filterId);
  sctx.putImageData(imgData, 0, 0);

  const vignetteAlpha = getFilterVignetteAlpha(filterId);
  if (vignetteAlpha > 0) {
    const cx = dstW / 2;
    const cy = dstH / 2;
    const outerR = Math.hypot(cx, cy);
    const grad = sctx.createRadialGradient(cx, cy, outerR * 0.45, cx, cy, outerR);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0)');
    grad.addColorStop(1, `rgba(18, 10, 8, ${vignetteAlpha})`);
    sctx.fillStyle = grad;
    sctx.fillRect(0, 0, dstW, dstH);
  }

  if (cache) {
    if (cache.size > 48) {
      const oldest = cache.keys().next().value;
      if (oldest) cache.delete(oldest);
    }
    cache.set(cacheKey, scratch);
  }

  ctx.drawImage(scratch, dstX, dstY, dstW, dstH);
}

function drawEmptySlotPlaceholder(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
): void {
  ctx.save();
  ctx.fillStyle = '#25211E';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#9C948C';
  ctx.font = '600 28px "Inter", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2);
  ctx.restore();
}

function paintBaseStrip(
  ctx: CanvasRenderingContext2D,
  layout: LayoutSpec,
  options: BaseStripOptions,
): void {
  const template = getTemplate(options.templateId);
  drawTemplateBackground(ctx, layout, template);

  for (const slot of layout.slots) {
    const photo = options.slots[slot.sourceIndex] ?? null;
    ctx.save();
    applySlotClip(ctx, slot, template);
    if (photo) {
      drawSlotPhoto(
        ctx,
        photo,
        slot.x,
        slot.y,
        slot.width,
        slot.height,
        options.filterId,
        options.filteredSlotCache,
      );
    } else {
      drawEmptySlotPlaceholder(
        ctx,
        slot.x,
        slot.y,
        slot.width,
        slot.height,
        `Slot ${slot.sourceIndex + 1}`,
      );
    }
    ctx.restore();
  }

  drawTemplateOverlay(
    ctx,
    layout,
    template,
    options.title,
    options.dateText,
    options.showCutGuide ?? true,
  );
}

export function renderBaseStripToCanvas(
  canvas: HTMLCanvasElement,
  options: BaseStripOptions,
): void {
  const layout = getLayout(options.layoutId);

  if (canvas.width !== layout.canvasWidth) canvas.width = layout.canvasWidth;
  if (canvas.height !== layout.canvasHeight) canvas.height = layout.canvasHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  if (typeof ctx.setTransform === 'function') {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }
  paintBaseStrip(ctx, layout, options);
}

/** Lightweight scaled render for peeking prev/next carousel slides to stay low-RAM on iOS Safari. */
export function renderScaledStripToCanvas(
  canvas: HTMLCanvasElement,
  options: RenderStripOptions,
  scale = 0.45,
): void {
  const layout = getLayout(options.layoutId);
  const w = Math.max(1, Math.round(layout.canvasWidth * scale));
  const h = Math.max(1, Math.round(layout.canvasHeight * scale));

  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  if (typeof ctx.setTransform === 'function') {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }
  ctx.save();
  ctx.clearRect(0, 0, w, h);
  ctx.scale(scale, scale);

  paintBaseStrip(ctx, layout, options);

  if (options.stickers && options.stickers.length > 0) {
    drawStickers(ctx, options.stickers, layout, {
      mirrorTwin: options.mirrorStickersOnTwin ?? false,
      selectedId: null,
      includeSelection: false,
    });
  }

  ctx.restore();
}

export function renderStripToCanvas(
  canvas: HTMLCanvasElement,
  options: RenderStripOptions,
  preRenderedBase?: HTMLCanvasElement | null,
): void {
  const layout = getLayout(options.layoutId);

  if (canvas.width !== layout.canvasWidth) canvas.width = layout.canvasWidth;
  if (canvas.height !== layout.canvasHeight) canvas.height = layout.canvasHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  if (
    preRenderedBase &&
    preRenderedBase.width === layout.canvasWidth &&
    preRenderedBase.height === layout.canvasHeight
  ) {
    if (typeof ctx.setTransform === 'function') {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    }
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(preRenderedBase, 0, 0);
  } else {
    renderBaseStripToCanvas(canvas, options);
  }

  if (options.stickers && options.stickers.length > 0) {
    drawStickers(ctx, options.stickers, layout, {
      mirrorTwin: options.mirrorStickersOnTwin ?? false,
      selectedId: options.selectedStickerId ?? null,
      includeSelection: options.includeSelection ?? false,
    });
  }
}

/** Slices the left 600x1800 strip out of a 4R double-strip canvas for ready-to-share vertical posts. */
export function renderSingleStripSlice(
  sourceCanvas: HTMLCanvasElement,
  layout: LayoutSpec,
): HTMLCanvasElement {
  const targetWidth = layout.isDoubleStrip ? Math.round(layout.canvasWidth / 2) : layout.canvasWidth;
  const out = document.createElement('canvas');
  out.width = targetWidth;
  out.height = layout.canvasHeight;
  const octx = out.getContext('2d');
  if (octx) {
    octx.drawImage(
      sourceCanvas,
      0,
      0,
      targetWidth,
      layout.canvasHeight,
      0,
      0,
      targetWidth,
      layout.canvasHeight,
    );
  }
  return out;
}

export function renderFilterThumbnail(
  source: CanvasImageSource,
  srcW: number,
  srcH: number,
  filterId: FilterId,
  width = 160,
  height = 120,
): string {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return '';

  const crop = computeCoverCrop(srcW, srcH, width, height);
  ctx.drawImage(source, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, width, height);

  if (filterId !== 'original') {
    const imgData = ctx.getImageData(0, 0, width, height);
    applyPixelFilter(imgData.data, filterId);
    ctx.putImageData(imgData, 0, 0);
  }

  return canvas.toDataURL('image/jpeg', 0.86);
}

// Procedural studio photobox demo poses (alternating couple & solo moods) so no private photos ship in the repo.
function createDemoPoseCanvas(seed: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 240;
  c.height = 180;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  // Varied warm studio curtain backdrops per pose
  const palettes: readonly [string, string, string][] = [
    ['#8C1D30', '#BA2F45', '#6E1322'],
    ['#C95D72', '#E28296', '#9D3B50'],
    ['#3B4C7A', '#566DA6', '#273459'],
    ['#A8442E', '#D1674E', '#7D2C1B'],
  ];
  const [c0, c1, c2] = palettes[(seed - 1) % palettes.length]!;
  const bg = ctx.createLinearGradient(0, 0, 240, 0);
  bg.addColorStop(0, c0);
  bg.addColorStop(0.28, c1);
  bg.addColorStop(0.55, c2);
  bg.addColorStop(0.8, c1);
  bg.addColorStop(1, c0);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 240, 180);

  // Soft curtain drapery folds
  ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
  for (let x = 16; x < 240; x += 34) {
    ctx.fillRect(x, 0, 10, 180);
  }
  ctx.fillStyle = 'rgba(255, 245, 232, 0.08)';
  for (let x = 26; x < 240; x += 34) {
    ctx.fillRect(x, 0, 6, 180);
  }

  const drawStylizedPerson = (
    px: number,
    py: number,
    headR: number,
    shirt: string,
    hair: string,
    longHair: boolean,
    tilt: number,
    wink: boolean,
  ) => {
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(tilt);

    // Back hair for long hairstyle
    if (longHair) {
      ctx.fillStyle = hair;
      ctx.beginPath();
      ctx.ellipse(0, headR * 0.55, headR * 1.24, headR * 1.48, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Shoulders & sweater
    ctx.fillStyle = shirt;
    ctx.beginPath();
    ctx.ellipse(0, headR * 2.15, headR * 1.5, headR * 1.72, 0, Math.PI, 0);
    ctx.fill();
    // Crisp collar highlight
    ctx.fillStyle = 'rgba(255, 250, 244, 0.82)';
    ctx.beginPath();
    ctx.arc(0, headR * 0.96, headR * 0.42, 0, Math.PI);
    ctx.fill();

    // Neck & head
    ctx.fillStyle = '#E8BE9E';
    ctx.fillRect(-headR * 0.28, headR * 0.65, headR * 0.56, headR * 0.45);
    ctx.fillStyle = '#F6D5BC';
    ctx.beginPath();
    ctx.arc(0, 0, headR, 0, Math.PI * 2);
    ctx.fill();

    // Rosy studio blush
    ctx.fillStyle = 'rgba(232, 102, 122, 0.34)';
    ctx.beginPath();
    ctx.ellipse(-headR * 0.44, headR * 0.2, headR * 0.22, headR * 0.13, 0, 0, Math.PI * 2);
    ctx.ellipse(headR * 0.44, headR * 0.2, headR * 0.22, headR * 0.13, 0, 0, Math.PI * 2);
    ctx.fill();

    // Minimal playful expression (eyes + smile)
    ctx.fillStyle = '#2A1D19';
    ctx.strokeStyle = '#2A1D19';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(-headR * 0.32, 0, 2.4, 0, Math.PI * 2);
    ctx.fill();
    if (wink) {
      ctx.beginPath();
      ctx.arc(headR * 0.32, 0, 4, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(headR * 0.32, 0, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(0, headR * 0.22, headR * 0.22, 0.18 * Math.PI, 0.82 * Math.PI);
    ctx.stroke();

    // Hair bangs / crown
    ctx.fillStyle = hair;
    ctx.beginPath();
    ctx.arc(0, -headR * 0.18, headR * 1.05, Math.PI * 0.98, Math.PI * 2.02);
    ctx.fill();
    ctx.restore();
  };

  // Mix couple poses (seeds 1,2,4,5,7,8) and solo center poses (seeds 3,6)
  if (seed % 3 === 0) {
    drawStylizedPerson(120, 88, 29, '#F2E7D8', '#2C201C', true, (seed % 2 === 0 ? -1 : 1) * 0.08, true);
  } else {
    const lean = seed % 2 === 0 ? 0.1 : -0.08;
    drawStylizedPerson(86, 94, 24, '#242429', '#251C19', true, lean, seed % 4 === 1);
    drawStylizedPerson(152, 88, 25, '#F4E5D2', '#2E231F', false, -lean * 0.85, false);
  }

  // Warm direct photobox flash glow + subtle vignette
  const flash = ctx.createRadialGradient(120, 78, 12, 120, 90, 136);
  flash.addColorStop(0, 'rgba(255, 248, 236, 0.28)');
  flash.addColorStop(0.65, 'rgba(255, 232, 212, 0.04)');
  flash.addColorStop(1, 'rgba(14, 6, 10, 0.32)');
  ctx.fillStyle = flash;
  ctx.fillRect(0, 0, 240, 180);

  return c;
}

const cachedDemoPoseSlots = new Map<number, PhotoSlot>();

function getDemoPoseSlot(idx: number): PhotoSlot {
  let slot = cachedDemoPoseSlots.get(idx);
  if (!slot) {
    const pose = createDemoPoseCanvas(idx + 1);
    slot = {
      id: `demo-${idx}`,
      image: {
        source: pose,
        width: pose.width,
        height: pose.height,
        previewUrl: '',
        close: () => {},
      },
    };
    cachedDemoPoseSlots.set(idx, slot);
  }
  return slot;
}

export function createDemoSampleStrip(
  layoutId: LayoutId,
  templateId: TemplateId,
  scale = 0.25,
): HTMLCanvasElement {
  const layout = getLayout(layoutId);
  const demoSlots: PhotoSlot[] = Array.from({ length: layout.slotCount }, (_, idx) =>
    getDemoPoseSlot(idx),
  );

  // Render directly at target thumbnail scale so iOS Safari never allocates throwaway 1200x1800 canvases.
  const out = document.createElement('canvas');
  renderScaledStripToCanvas(
    out,
    {
      layoutId,
      templateId,
      filterId: 'original',
      slots: demoSlots,
      title: 'Bilik Foto',
      dateText: '01.12.26',
    },
    scale,
  );
  return out;
}
