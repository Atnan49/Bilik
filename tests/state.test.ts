import { describe, expect, it, vi } from 'vitest';
import {
  addSticker,
  clearAllSlots,
  clearSlotPhoto,
  clearStickers,
  createInitialState,
  duplicateSticker,
  findNextEmptySlot,
  getAutoSessionStepDelayMs,
  isReadyForEditor,
  removeSticker,
  selectLayout,
  setSlotPhoto,
  swapSlotPhotos,
  updateSlotCrop,
  updateSticker,
} from '../src/state';
import type { PhotoSlot } from '../src/types';

function makePhoto(id: string): PhotoSlot {
  return {
    id,
    image: {
      source: {} as CanvasImageSource,
      width: 640,
      height: 480,
      previewUrl: `blob:${id}`,
      close: vi.fn(),
    },
  };
}

describe('session state machine', () => {
  it('starts on landing step with double-8 and 8 empty slots', () => {
    const state = createInitialState();
    expect(state.step).toBe('landing');
    expect(state.layoutId).toBe('double-8');
    expect(state.slots).toHaveLength(8);
    expect(state.filterId).toBe('flash');
    expect(state.templateId).toBe('love-letter');
    expect(state.title).toBe('Bilik Foto');
    expect(state.showCutGuide).toBe(true);
    expect(state.exportFormat).toBe('png');
    expect(isReadyForEditor(state)).toBe(false);
  });

  it('preserves photos and returns trimmed slots when shrinking layout from 8 to 4', () => {
    let state = createInitialState();
    for (let i = 0; i < 6; i += 1) {
      state = setSlotPhoto(state, i, makePhoto(`p${i}`)).state;
    }
    state = { ...state, activeSlotIndex: 5 };

    const { state: next, removedSlots } = selectLayout(state, 'single-4');
    expect(next.slots).toHaveLength(4);
    expect(next.slots.map((s) => s?.id)).toEqual(['p0', 'p1', 'p2', 'p3']);
    expect(removedSlots.map((s) => s.id)).toEqual(['p4', 'p5']);
    expect(next.activeSlotIndex).toBeLessThan(4);
    expect(isReadyForEditor(next)).toBe(true);
  });

  it('preserves photos and expands empty slots when growing layout from 3 to 8', () => {
    let { state } = selectLayout(createInitialState(), 'single-3');
    for (let i = 0; i < 3; i += 1) {
      state = setSlotPhoto(state, i, makePhoto(`p${i}`)).state;
    }
    const { state: grown, removedSlots } = selectLayout(state, 'double-8');
    expect(grown.slots).toHaveLength(8);
    expect(removedSlots).toHaveLength(0);
    expect(grown.slots.slice(0, 3).map((s) => s?.id)).toEqual(['p0', 'p1', 'p2']);
    expect(grown.activeSlotIndex).toBe(3);
  });

  it('wraps around to earlier empty slots in findNextEmptySlot and returns -1 when full', () => {
    let state = createInitialState();
    for (const idx of [0, 2, 3, 4, 5, 6, 7]) {
      state = setSlotPhoto(state, idx, makePhoto(`p${idx}`)).state;
    }
    expect(findNextEmptySlot(state.slots, 4)).toBe(1);

    state = setSlotPhoto(state, 1, makePhoto('p1')).state;
    expect(findNextEmptySlot(state.slots, 4)).toBe(-1);
  });

  it('enforces 1500ms minimum pose interval in auto-session when timer is 0 (Langsung)', () => {
    expect(getAutoSessionStepDelayMs(0)).toBe(1500);
    expect(getAutoSessionStepDelayMs(3)).toBe(3000);
    expect(getAutoSessionStepDelayMs(5)).toBe(5000);
  });

  it('clears individual and all slots cleanly while returning removed media for disposal', () => {
    let state = createInitialState();
    state = setSlotPhoto(state, 0, makePhoto('p0')).state;
    state = setSlotPhoto(state, 1, makePhoto('p1')).state;

    const single = clearSlotPhoto(state, 0);
    expect(single.removed?.id).toBe('p0');
    expect(single.state.slots[0]).toBeNull();
    expect(single.state.activeSlotIndex).toBe(0);

    const cleared = clearAllSlots(single.state);
    expect(cleared.removedSlots.map((s) => s.id)).toEqual(['p1']);
    expect(cleared.state.slots.every((s) => s === null)).toBe(true);
  });

  it('manages sticker add, update clamping, duplicate, remove, and clear', () => {
    let state = createInitialState();
    state = addSticker(state, '   ');
    expect(state.stickers).toHaveLength(0);

    state = addSticker(state, '🎀');
    expect(state.stickers).toHaveLength(1);
    expect(state.stickers[0]!.text).toBe('🎀');
    const id = state.selectedStickerId!;
    expect(id).toBeTruthy();

    state = updateSticker(state, id, { nx: 1.8, ny: -0.5, scale: 3.0 });
    expect(state.stickers[0]!.nx).toBe(0.96);
    expect(state.stickers[0]!.ny).toBe(0.04);
    expect(state.stickers[0]!.scale).toBeLessThanOrEqual(2.2);

    state = duplicateSticker(state, id);
    expect(state.stickers).toHaveLength(2);
    expect(state.selectedStickerId).not.toBe(id);

    state = removeSticker(state, state.selectedStickerId!);
    expect(state.stickers).toHaveLength(1);

    state = clearStickers(state);
    expect(state.stickers).toHaveLength(0);
    expect(state.selectedStickerId).toBeNull();
  });

  it('swaps slot photos safely and clamps per-slot crop pan offsets in [-1, 1]', () => {
    let state = createInitialState();
    state = setSlotPhoto(state, 0, makePhoto('p0')).state;
    state = setSlotPhoto(state, 2, makePhoto('p2')).state;

    state = updateSlotCrop(state, 0, { cropX: -2.4, cropY: 0.356 });
    expect(state.slots[0]?.cropX).toBe(-1);
    expect(state.slots[0]?.cropY).toBe(0.36);

    const swapped = swapSlotPhotos(state, 0, 2);
    expect(swapped.slots[0]?.id).toBe('p2');
    expect(swapped.slots[2]?.id).toBe('p0');
    expect(swapped.slots[2]?.cropY).toBe(0.36);
    expect(swapped.activeSlotIndex).toBe(2);

    // Out-of-bounds or same-index swap returns unchanged state reference.
    expect(swapSlotPhotos(swapped, 1, 1)).toBe(swapped);
    expect(swapSlotPhotos(swapped, -1, 2)).toBe(swapped);
  });
});
