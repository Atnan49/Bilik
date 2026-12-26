import type { LayoutId, LayoutSpec, SlotRect } from './types';

function buildDoubleStripSlots(duplicateHalf: boolean): readonly SlotRect[] {
  const ys = [56, 448, 992, 1384] as const;
  const slots: SlotRect[] = [];

  for (let i = 0; i < ys.length; i += 1) {
    slots.push({ x: 60, y: ys[i]!, width: 480, height: 360, sourceIndex: i, column: 0 });
  }
  for (let i = 0; i < ys.length; i += 1) {
    slots.push({
      x: 660,
      y: ys[i]!,
      width: 480,
      height: 360,
      sourceIndex: duplicateHalf ? i : i + 4,
      column: 1,
    });
  }

  return slots;
}

const DOUBLE_TITLE_BANDS = [
  { x: 0, y: 808, width: 600, height: 184, column: 0 as const },
  { x: 600, y: 808, width: 600, height: 184, column: 1 as const },
] as const;

export const LAYOUTS: readonly LayoutSpec[] = [
  {
    id: 'double-8',
    name: 'Double Strip 4R (8 Foto)',
    shortLabel: 'Double 8 Foto',
    description:
      'Dua strip vertikal berdampingan berisi 8 pose berbeda, pita judul di tengah, dan pasangan warna bingkai saling tukar.',
    sizeLabel: '1200 x 1800 px (4R)',
    slotCount: 8,
    canvasWidth: 1200,
    canvasHeight: 1800,
    slotAspect: 4 / 3,
    isDoubleStrip: true,
    duplicateHalf: false,
    slots: buildDoubleStripSlots(false),
    titleBands: DOUBLE_TITLE_BANDS,
    featuredBadge: 'Gaya Box to Box',
  },
  {
    id: 'double-4-twin',
    name: 'Double Strip 4 Kembar',
    shortLabel: 'Double 4 Kembar',
    description: '4 pose diduplikat kiri-kanan, siap cetak 4R lalu potong jadi dua strip.',
    sizeLabel: '1200 x 1800 px (4R)',
    slotCount: 4,
    canvasWidth: 1200,
    canvasHeight: 1800,
    slotAspect: 4 / 3,
    isDoubleStrip: true,
    duplicateHalf: true,
    slots: buildDoubleStripSlots(true),
    titleBands: DOUBLE_TITLE_BANDS,
  },
  {
    id: 'single-4',
    name: 'Single Strip 4-Cut',
    shortLabel: 'Single 4-Cut',
    description: 'Satu strip vertikal klasik 4 pose dengan judul dan cap tanggal di bawah.',
    sizeLabel: '600 x 1800 px',
    slotCount: 4,
    canvasWidth: 600,
    canvasHeight: 1800,
    slotAspect: 4 / 3,
    isDoubleStrip: false,
    duplicateHalf: false,
    slots: [
      { x: 60, y: 56, width: 480, height: 360, sourceIndex: 0, column: 0 },
      { x: 60, y: 444, width: 480, height: 360, sourceIndex: 1, column: 0 },
      { x: 60, y: 832, width: 480, height: 360, sourceIndex: 2, column: 0 },
      { x: 60, y: 1220, width: 480, height: 360, sourceIndex: 3, column: 0 },
    ],
    titleBands: [{ x: 0, y: 1580, width: 600, height: 220, column: 0 }],
  },
  {
    id: 'single-3',
    name: 'Single Strip 3-Cut',
    shortLabel: 'Single 3-Cut',
    description: 'Tiga bingkai lebih lega, cocok untuk potret dekat atau berdua.',
    sizeLabel: '600 x 1800 px',
    slotCount: 3,
    canvasWidth: 600,
    canvasHeight: 1800,
    slotAspect: 480 / 450,
    isDoubleStrip: false,
    duplicateHalf: false,
    slots: [
      { x: 60, y: 64, width: 480, height: 450, sourceIndex: 0, column: 0 },
      { x: 60, y: 546, width: 480, height: 450, sourceIndex: 1, column: 0 },
      { x: 60, y: 1028, width: 480, height: 450, sourceIndex: 2, column: 0 },
    ],
    titleBands: [{ x: 0, y: 1478, width: 600, height: 322, column: 0 }],
  },
  {
    id: 'grid-2x2',
    name: 'Grid 2x2 Kartu 4R',
    shortLabel: 'Grid 2x2',
    description: 'Empat foto besar dalam satu lembar 4R seperti kartu pos kolase.',
    sizeLabel: '1200 x 1800 px (4R)',
    slotCount: 4,
    canvasWidth: 1200,
    canvasHeight: 1800,
    slotAspect: 520 / 650,
    isDoubleStrip: false,
    duplicateHalf: false,
    slots: [
      { x: 64, y: 64, width: 520, height: 650, sourceIndex: 0, column: 0 },
      { x: 616, y: 64, width: 520, height: 650, sourceIndex: 1, column: 0 },
      { x: 64, y: 746, width: 520, height: 650, sourceIndex: 2, column: 0 },
      { x: 616, y: 746, width: 520, height: 650, sourceIndex: 3, column: 0 },
    ],
    titleBands: [{ x: 0, y: 1396, width: 1200, height: 404, column: 0 }],
  },
  {
    id: 'grid-2x3',
    name: 'Grid 2x3 Kartu 4R',
    shortLabel: 'Grid 2x3 (6 Foto)',
    description: 'Enam pose dalam satu lembar 4R rapi, pas untuk sesi beramai-ramai.',
    sizeLabel: '1200 x 1800 px (4R)',
    slotCount: 6,
    canvasWidth: 1200,
    canvasHeight: 1800,
    slotAspect: 520 / 410,
    isDoubleStrip: false,
    duplicateHalf: false,
    slots: [
      { x: 64, y: 64, width: 520, height: 410, sourceIndex: 0, column: 0 },
      { x: 616, y: 64, width: 520, height: 410, sourceIndex: 1, column: 0 },
      { x: 64, y: 506, width: 520, height: 410, sourceIndex: 2, column: 0 },
      { x: 616, y: 506, width: 520, height: 410, sourceIndex: 3, column: 0 },
      { x: 64, y: 948, width: 520, height: 410, sourceIndex: 4, column: 0 },
      { x: 616, y: 948, width: 520, height: 410, sourceIndex: 5, column: 0 },
    ],
    titleBands: [{ x: 0, y: 1388, width: 1200, height: 412, column: 0 }],
  },
];

export function getLayout(id: LayoutId): LayoutSpec {
  const found = LAYOUTS.find((item) => item.id === id);
  return found ?? LAYOUTS[0]!;
}

export interface CropRect {
  readonly sx: number;
  readonly sy: number;
  readonly sw: number;
  readonly sh: number;
}

function clampPan(v: number): number {
  if (!Number.isFinite(v)) return 0;
  if (v < -1) return -1;
  if (v > 1) return 1;
  return v;
}

export function getCoverCropSlack(
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number,
): { readonly canPanX: boolean; readonly canPanY: boolean } {
  if (
    !Number.isFinite(srcW) ||
    !Number.isFinite(srcH) ||
    !Number.isFinite(dstW) ||
    !Number.isFinite(dstH) ||
    srcW <= 0 ||
    srcH <= 0 ||
    dstW <= 0 ||
    dstH <= 0
  ) {
    return { canPanX: false, canPanY: false };
  }

  const srcAspect = srcW / srcH;
  const dstAspect = dstW / dstH;
  if (srcAspect > dstAspect) {
    const sw = srcH * dstAspect;
    return { canPanX: srcW - sw > 2, canPanY: false };
  }

  const sh = srcW / dstAspect;
  return { canPanX: false, canPanY: srcH - sh > 2 };
}

export function computeCoverCrop(
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number,
  panX = 0,
  panY = 0,
): CropRect {
  if (
    !Number.isFinite(srcW) ||
    !Number.isFinite(srcH) ||
    !Number.isFinite(dstW) ||
    !Number.isFinite(dstH) ||
    srcW <= 0 ||
    srcH <= 0 ||
    dstW <= 0 ||
    dstH <= 0
  ) {
    return {
      sx: 0,
      sy: 0,
      sw: Number.isFinite(srcW) ? Math.max(0, srcW) : 0,
      sh: Number.isFinite(srcH) ? Math.max(0, srcH) : 0,
    };
  }

  const srcAspect = srcW / srcH;
  const dstAspect = dstW / dstH;

  if (srcAspect > dstAspect) {
    const sw = srcH * dstAspect;
    const maxOffset = (srcW - sw) / 2;
    return { sx: maxOffset + clampPan(panX) * maxOffset, sy: 0, sw, sh: srcH };
  }

  const sh = srcW / dstAspect;
  const maxOffset = (srcH - sh) / 2;
  return { sx: 0, sy: maxOffset + clampPan(panY) * maxOffset, sw: srcW, sh };
}
