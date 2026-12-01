import { getLayout } from './layouts';
import { clampStickerCoord, STICKER_COLORS } from './stickers';
import type {
  AppState,
  CameraTimerSeconds,
  LayoutId,
  PhotoSlot,
  StickerItem,
  StickerKind,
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
    templateId: 'box-polka',
    filterId: 'flash',
    title: 'Bilik Foto',
    showDate: true,
    stickers: [],
    selectedStickerId: null,
    stickerColor: STICKER_COLORS[0]!.hex,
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

function sliceStickerText(raw: string): string {
  return Array.from(raw.trim()).slice(0, 12).join('');
}

export function addSticker(
  state: AppState,
  kind: StickerKind,
  customText?: string,
): AppState {
  const layout = getLayout(state.layoutId);
  const idx = state.stickers.length;
  const baseX = layout.duplicateHalf
    ? 0.25 + ((idx % 3) - 1) * 0.06
    : 0.5 + ((idx % 5) - 2) * 0.06;
  const baseY = 0.24 + (idx % 3) * 0.07;

  const item: StickerItem = {
    id: nextStickerId(),
    kind,
    nx: clampStickerCoord(baseX),
    ny: clampStickerCoord(baseY),
    scale: 1,
    rotation: 0,
    color: state.stickerColor,
    ...(kind === 'custom-text' ? { customText: sliceStickerText(customText ?? '') } : {}),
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
  patch: Partial<Pick<StickerItem, 'nx' | 'ny' | 'scale' | 'rotation' | 'color' | 'customText'>>,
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
      ...(patch.color !== undefined ? { color: patch.color } : {}),
      ...(patch.customText !== undefined
        ? { customText: sliceStickerText(patch.customText) }
        : {}),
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
