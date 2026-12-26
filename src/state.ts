import { getLayout } from './layouts';
import { clampStickerCoord } from './stickers';
import type {
  AppState,
  CameraTimerSeconds,
  LayoutId,
  PhotoSlot,
  StickerItem,
} from './types';

let stickerCounter = 0;

function nextStickerId(): string {
  stickerCounter += 1;
  return `st-${stickerCounter}-${Date.now().toString(36)}`;
}

function clampScale(scale: number): number {
  if (Number.isNaN(scale)) return 1;
  return Math.max(0.45, Math.min(2.2, scale));
}

function clampRotation(deg: number): number {
  if (Number.isNaN(deg)) return 0;
  let r = deg % 360;
  if (r > 180) r -= 360;
  if (r < -180) r += 360;
  return Math.round(r);
}

export function createInitialState(): AppState {
  const layout = getLayout('double-8');
  return {
    step: 'landing',
    layoutId: layout.id,
    captureMode: 'camera',
    editorTab: 'frame',
    slots: Array.from({ length: layout.slotCount }, () => null),
    activeSlotIndex: 0,
    timerSeconds: 3,
    mirror: true,
    facingMode: 'user',
    flashEnabled: true,
    templateId: 'love-letter',
    filterId: 'flash',
    title: 'Bilik Foto',
    showDate: true,
    showCutGuide: true,
    exportFormat: 'png',
    stickers: [],
    selectedStickerId: null,
    mirrorStickersOnTwin: true,
  };
}

export function findNextEmptySlot(
  slots: readonly (PhotoSlot | null)[],
  fromIndex = 0,
): number {
  const len = slots.length;
  if (len === 0) return -1;
  const start = ((fromIndex % len) + len) % len;
  for (let offset = 0; offset < len; offset += 1) {
    const idx = (start + offset) % len;
    if (slots[idx] === null) {
      return idx;
    }
  }
  return -1;
}

export function isReadyForEditor(state: AppState): boolean {
  return state.slots.length > 0 && state.slots.every((slot) => slot !== null);
}

export function getAutoSessionStepDelayMs(timerSeconds: CameraTimerSeconds): number {
  return timerSeconds === 0 ? 1500 : timerSeconds * 1000;
}

export function selectLayout(
  state: AppState,
  layoutId: LayoutId,
): { state: AppState; removedSlots: PhotoSlot[] } {
  const target = getLayout(layoutId);
  const nextSlots: (PhotoSlot | null)[] = Array.from({ length: target.slotCount }, (_, i) =>
    i < state.slots.length ? (state.slots[i] ?? null) : null,
  );

  const removedSlots: PhotoSlot[] = [];
  for (let i = target.slotCount; i < state.slots.length; i += 1) {
    const extra = state.slots[i];
    if (extra) removedSlots.push(extra);
  }

  const clampedCursor = Math.min(state.activeSlotIndex, target.slotCount - 1);
  const nextEmpty = findNextEmptySlot(nextSlots, clampedCursor);
  const activeSlotIndex = nextEmpty !== -1 ? nextEmpty : clampedCursor;

  return {
    state: {
      ...state,
      layoutId,
      slots: nextSlots,
      activeSlotIndex,
      mirrorStickersOnTwin: state.mirrorStickersOnTwin,
    },
    removedSlots,
  };
}

export function setSlotPhoto(
  state: AppState,
  index: number,
  photo: PhotoSlot,
): { state: AppState; replaced: PhotoSlot | null } {
  if (index < 0 || index >= state.slots.length) {
    return { state, replaced: null };
  }

  const replaced = state.slots[index] ?? null;
  const nextSlots = state.slots.slice();
  nextSlots[index] = photo;

  const nextEmpty = findNextEmptySlot(nextSlots, (index + 1) % nextSlots.length);
  const activeSlotIndex = nextEmpty !== -1 ? nextEmpty : index;

  return {
    state: {
      ...state,
      slots: nextSlots,
      activeSlotIndex,
    },
    replaced,
  };
}

export function clearSlotPhoto(
  state: AppState,
  index: number,
): { state: AppState; removed: PhotoSlot | null } {
  if (index < 0 || index >= state.slots.length) {
    return { state, removed: null };
  }

  const removed = state.slots[index] ?? null;
  const nextSlots = state.slots.slice();
  nextSlots[index] = null;

  return {
    state: {
      ...state,
      slots: nextSlots,
      activeSlotIndex: index,
    },
    removed,
  };
}

export function clearAllSlots(state: AppState): { state: AppState; removedSlots: PhotoSlot[] } {
  const removedSlots = state.slots.filter((slot): slot is PhotoSlot => slot !== null);
  return {
    state: {
      ...state,
      slots: Array.from({ length: state.slots.length }, () => null),
      activeSlotIndex: 0,
    },
    removedSlots,
  };
}

function clampCropOffset(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.round(Math.max(-1, Math.min(1, v)) * 100) / 100;
}

export function swapSlotPhotos(state: AppState, indexA: number, indexB: number): AppState {
  if (
    indexA === indexB ||
    indexA < 0 ||
    indexB < 0 ||
    indexA >= state.slots.length ||
    indexB >= state.slots.length
  ) {
    return state;
  }

  const nextSlots = state.slots.slice();
  const temp = nextSlots[indexA] ?? null;
  nextSlots[indexA] = nextSlots[indexB] ?? null;
  nextSlots[indexB] = temp;

  return {
    ...state,
    slots: nextSlots,
    activeSlotIndex: indexB,
  };
}

export function updateSlotCrop(
  state: AppState,
  index: number,
  patch: { readonly cropX?: number; readonly cropY?: number },
): AppState {
  if (index < 0 || index >= state.slots.length) return state;
  const target = state.slots[index];
  if (!target) return state;

  const nextCropX = patch.cropX !== undefined ? clampCropOffset(patch.cropX) : (target.cropX ?? 0);
  const nextCropY = patch.cropY !== undefined ? clampCropOffset(patch.cropY) : (target.cropY ?? 0);
  if (nextCropX === (target.cropX ?? 0) && nextCropY === (target.cropY ?? 0)) {
    return state;
  }

  const nextSlots = state.slots.slice();
  nextSlots[index] = {
    ...target,
    cropX: nextCropX,
    cropY: nextCropY,
  };

  return {
    ...state,
    slots: nextSlots,
  };
}

function sliceStickerText(raw: string): string {
  return Array.from(raw.trim()).slice(0, 12).join('');
}

export function addSticker(state: AppState, rawText: string): AppState {
  const text = sliceStickerText(rawText);
  if (!text) return state;

  const layout = getLayout(state.layoutId);
  const idx = state.stickers.length;
  const baseX = layout.duplicateHalf
    ? 0.25 + ((idx % 3) - 1) * 0.06
    : 0.5 + ((idx % 5) - 2) * 0.06;
  const baseY = 0.24 + (idx % 3) * 0.07;

  const item: StickerItem = {
    id: nextStickerId(),
    text,
    nx: clampStickerCoord(baseX),
    ny: clampStickerCoord(baseY),
    scale: 1,
    rotation: 0,
  };

  return {
    ...state,
    stickers: [...state.stickers, item],
    selectedStickerId: item.id,
  };
}

export function updateSticker(
  state: AppState,
  id: string,
  patch: Partial<Pick<StickerItem, 'nx' | 'ny' | 'scale' | 'rotation' | 'text'>>,
): AppState {
  let changed = false;
  const stickers = state.stickers.map((item) => {
    if (item.id !== id) return item;
    changed = true;
    return {
      ...item,
      ...(patch.nx !== undefined ? { nx: clampStickerCoord(patch.nx) } : {}),
      ...(patch.ny !== undefined ? { ny: clampStickerCoord(patch.ny) } : {}),
      ...(patch.scale !== undefined ? { scale: clampScale(patch.scale) } : {}),
      ...(patch.rotation !== undefined ? { rotation: clampRotation(patch.rotation) } : {}),
      ...(patch.text !== undefined ? { text: sliceStickerText(patch.text) } : {}),
    };
  });

  return changed ? { ...state, stickers } : state;
}

export function duplicateSticker(state: AppState, id: string): AppState {
  const source = state.stickers.find((item) => item.id === id);
  if (!source) return state;

  const copy: StickerItem = {
    ...source,
    id: nextStickerId(),
    nx: clampStickerCoord(source.nx + 0.04),
    ny: clampStickerCoord(source.ny + 0.03),
  };

  return {
    ...state,
    stickers: [...state.stickers, copy],
    selectedStickerId: copy.id,
  };
}

export function removeSticker(state: AppState, id: string): AppState {
  const stickers = state.stickers.filter((item) => item.id !== id);
  if (stickers.length === state.stickers.length) return state;

  const selectedStickerId =
    state.selectedStickerId === id
      ? (stickers[stickers.length - 1]?.id ?? null)
      : state.selectedStickerId;

  return {
    ...state,
    stickers,
    selectedStickerId,
  };
}

export function clearStickers(state: AppState): AppState {
  if (state.stickers.length === 0 && state.selectedStickerId === null) return state;
  return {
    ...state,
    stickers: [],
    selectedStickerId: null,
  };
}
