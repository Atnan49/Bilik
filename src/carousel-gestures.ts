import { getLayout } from './layouts';
import { updateSticker } from './state';
import { hitTestStickerInstance } from './stickers';
import type { AppState } from './types';

export interface CarouselGestureHost {
  getState: () => AppState;
  setState: (next: AppState) => void;
  stepTemplate: (delta: -1 | 1) => void;
  renderEditorTabPanel: () => void;
  scheduleCanvasRender: (options?: { readonly skipPeeks?: boolean }) => void;
}

/**
 * Owns Step 3 carousel swipes (trackpad wheel, 1-finger touch, mouse/pen drag)
 * and direct sticker dragging, keeping peek slides frozen during active drag frames.
 */
export class CarouselGestureController {
  private dragState: {
    stickerId: string;
    pointerId: number;
    startItemNx: number;
    startItemNy: number;
    startPointerNx: number;
    startPointerNy: number;
  } | null = null;

  private swipeState: {
    pointerId: number;
    startX: number;
    startY: number;
    startTime: number;
    active: boolean;
    dx: number;
  } | null = null;

  private touchSwipeState: {
    touchId: number;
    startX: number;
    startY: number;
    startTime: number;
    active: boolean;
    dx: number;
  } | null = null;

  private wheelResetTimer: number | null = null;
  private suppressPeekClickUntil = 0;

  isPeekClickSuppressed(): boolean {
    return Date.now() < this.suppressPeekClickUntil;
  }

  clear(): void {
    this.dragState = null;
    this.swipeState = null;
    this.touchSwipeState = null;
    this.suppressPeekClickUntil = 0;
    if (this.wheelResetTimer !== null) {
      window.clearTimeout(this.wheelResetTimer);
      this.wheelResetTimer = null;
    }
  }

  bind(carousel: HTMLElement, canvas: HTMLCanvasElement, host: CarouselGestureHost): void {
    const track = carousel.querySelector<HTMLElement>('[data-carousel-track]');
    this.clear();

    const getNormalizedPosFromClient = (
      clientX: number,
      clientY: number,
    ): { nx: number; ny: number } | null => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      return {
        nx: (clientX - rect.left) / rect.width,
        ny: (clientY - rect.top) / rect.height,
      };
    };

    const hitTestStickerAt = (clientX: number, clientY: number) => {
      const state = host.getState();
      if (state.stickers.length === 0) return null;
      const pos = getNormalizedPosFromClient(clientX, clientY);
      if (!pos) return null;
      const layout = getLayout(state.layoutId);
      const hit = hitTestStickerInstance(
        state.stickers,
        layout,
        pos.nx,
        pos.ny,
        state.mirrorStickersOnTwin,
      );
      return hit ? { hit, pos } : null;
    };

    const resetTrackOffset = () => {
      if (!track) return;
      track.classList.remove('frame-carousel-track--dragging');
      track.style.transform = '';
    };

    // 1. Two-finger laptop trackpad horizontal swipe (and Shift + mouse wheel) anywhere over the preview stage.
    const wheelTarget = carousel.closest<HTMLElement>('.preview-stage-card') ?? carousel;
    let wheelAccumX = 0;
    let wheelLockedUntil = 0;

    wheelTarget.addEventListener(
      'wheel',
      (e) => {
        const absX = Math.abs(e.deltaX);
        const absY = Math.abs(e.deltaY);
        let rawDelta = 0;
        if (absX > absY && absX > 0) {
          rawDelta = e.deltaX;
        } else if (e.shiftKey && absY > 0) {
          rawDelta = e.deltaY;
        } else {
          return;
        }

        e.preventDefault();

        const unitScale = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 100 : 1;
        const delta = rawDelta * unitScale;

        if (this.wheelResetTimer !== null) {
          window.clearTimeout(this.wheelResetTimer);
        }
        this.wheelResetTimer = window.setTimeout(() => {
          wheelAccumX = 0;
          this.wheelResetTimer = null;
          if (!this.swipeState?.active && !this.touchSwipeState?.active) {
            resetTrackOffset();
          }
        }, 160);

        const now = Date.now();
        if (now < wheelLockedUntil) return;

        wheelAccumX += delta;

        if (track) {
          const previewShift = Math.max(-72, Math.min(72, -wheelAccumX * 0.65));
          track.classList.add('frame-carousel-track--dragging');
          track.style.transform = `translate3d(${previewShift}px, 0, 0)`;
        }

        if (Math.abs(wheelAccumX) >= 46) {
          const stepDir: -1 | 1 = wheelAccumX > 0 ? 1 : -1;
          wheelAccumX = 0;
          wheelLockedUntil = now + 320;
          resetTrackOffset();
          host.stepTemplate(stepDir);
        }
      },
      { passive: false },
    );

    // 2. Native mobile 1-finger touch swipe (keeps vertical page scrolling smooth on iOS & Android).
    carousel.addEventListener(
      'touchstart',
      (e) => {
        if (e.touches.length !== 1 || this.dragState) return;
        const touch = e.touches[0];
        if (!touch) return;

        if (e.target === canvas && hitTestStickerAt(touch.clientX, touch.clientY)) {
          return;
        }

        this.touchSwipeState = {
          touchId: touch.identifier,
          startX: touch.clientX,
          startY: touch.clientY,
          startTime: Date.now(),
          active: false,
          dx: 0,
        };
      },
      { passive: true },
    );

    carousel.addEventListener(
      'touchmove',
      (e) => {
        const swipe = this.touchSwipeState;
        if (!swipe) return;
        const touch = Array.from(e.touches).find((t) => t.identifier === swipe.touchId);
        if (!touch) return;

        const dx = touch.clientX - swipe.startX;
        const dy = touch.clientY - swipe.startY;

        if (!swipe.active) {
          if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
          if (Math.abs(dy) > Math.abs(dx)) {
            this.touchSwipeState = null;
            return;
          }
          swipe.active = true;
          track?.classList.add('frame-carousel-track--dragging');
        }

        e.preventDefault();
        swipe.dx = Math.max(-180, Math.min(180, dx));
        if (track) {
          track.style.transform = `translate3d(${swipe.dx}px, 0, 0)`;
        }
      },
      { passive: false },
    );

    const finishTouchSwipe = (e: TouchEvent) => {
      const swipe = this.touchSwipeState;
      if (!swipe) return;
      const matched = Array.from(e.changedTouches).find((t) => t.identifier === swipe.touchId);
      if (!matched) return;

      this.touchSwipeState = null;
      resetTrackOffset();

      if (e.type === 'touchcancel' || !swipe.active) return;

      const elapsed = Math.max(1, Date.now() - swipe.startTime);
      const isQuickFlick = Math.abs(swipe.dx) > 20 && elapsed < 240;
      const passedThreshold = Math.abs(swipe.dx) > 34 || isQuickFlick;

      if (passedThreshold) {
        this.suppressPeekClickUntil = Date.now() + 350;
        host.stepTemplate(swipe.dx < 0 ? 1 : -1);
      }
    };

    carousel.addEventListener('touchend', finishTouchSwipe, { passive: true });
    carousel.addEventListener('touchcancel', finishTouchSwipe, { passive: true });

    // 3. Pointer events for sticker dragging (all pointer types) and mouse/pen horizontal drag swipe.
    carousel.addEventListener('pointerdown', (e) => {
      const targetEl = e.target as HTMLElement | null;
      const state = host.getState();

      if (targetEl === canvas && state.stickers.length > 0) {
        const stickerHit = hitTestStickerAt(e.clientX, e.clientY);
        if (stickerHit) {
          const { hit, pos } = stickerHit;
          const item = hit.item;
          host.setState({ ...state, selectedStickerId: item.id });
          this.dragState = {
            stickerId: item.id,
            pointerId: e.pointerId,
            startItemNx: item.nx,
            startItemNy: item.ny,
            startPointerNx: pos.nx,
            startPointerNy: pos.ny,
          };
          canvas.classList.add('preview-canvas--dragging');
          if (typeof carousel.setPointerCapture === 'function') {
            try {
              carousel.setPointerCapture(e.pointerId);
            } catch {
              // Ignore synthetic events in tests.
            }
          }
          if (host.getState().editorTab === 'sticker') {
            host.renderEditorTabPanel();
          }
          host.scheduleCanvasRender({ skipPeeks: true });
          return;
        }
      }

      if (e.pointerType === 'touch') return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;

      this.swipeState = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        startTime: Date.now(),
        active: false,
        dx: 0,
      };
    });

    carousel.addEventListener('pointermove', (e) => {
      if (this.dragState && this.dragState.pointerId === e.pointerId) {
        const pos = getNormalizedPosFromClient(e.clientX, e.clientY);
        if (!pos) return;
        host.setState(
          updateSticker(host.getState(), this.dragState.stickerId, {
            nx: this.dragState.startItemNx + (pos.nx - this.dragState.startPointerNx),
            ny: this.dragState.startItemNy + (pos.ny - this.dragState.startPointerNy),
          }),
        );
        // Skip redrawing prev/next peek slides during active drag so 60 FPS stays smooth on mobile.
        host.scheduleCanvasRender({ skipPeeks: true });
        return;
      }

      if (!this.swipeState || this.swipeState.pointerId !== e.pointerId) return;
      const dx = e.clientX - this.swipeState.startX;
      const dy = e.clientY - this.swipeState.startY;

      if (!this.swipeState.active) {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        if (Math.abs(dy) > Math.abs(dx)) {
          this.swipeState = null;
          return;
        }
        this.swipeState.active = true;
        track?.classList.add('frame-carousel-track--dragging');
        if (typeof carousel.setPointerCapture === 'function') {
          try {
            carousel.setPointerCapture(e.pointerId);
          } catch {
            // Ignore synthetic events.
          }
        }
      }

      this.swipeState.dx = Math.max(-180, Math.min(180, dx));
      if (track) {
        track.style.transform = `translate3d(${this.swipeState.dx}px, 0, 0)`;
      }
    });

    const finishGesture = (e: PointerEvent) => {
      if (this.dragState && this.dragState.pointerId === e.pointerId) {
        this.dragState = null;
        canvas.classList.remove('preview-canvas--dragging');
        if (typeof carousel.releasePointerCapture === 'function') {
          try {
            carousel.releasePointerCapture(e.pointerId);
          } catch {
            // Pointer already released.
          }
        }
        // Sync peeking slides once the sticker drop settles.
        host.scheduleCanvasRender({ skipPeeks: false });
        return;
      }

      if (!this.swipeState || this.swipeState.pointerId !== e.pointerId) return;
      const swipe = this.swipeState;
      this.swipeState = null;
      resetTrackOffset();

      if (typeof carousel.releasePointerCapture === 'function') {
        try {
          carousel.releasePointerCapture(e.pointerId);
        } catch {
          // Ignore if not captured.
        }
      }

      const elapsed = Math.max(1, Date.now() - swipe.startTime);
      const isQuickFlick = Math.abs(swipe.dx) > 20 && elapsed < 240;
      const passedThreshold = Math.abs(swipe.dx) > 34 || isQuickFlick;

      if (swipe.active && passedThreshold) {
        this.suppressPeekClickUntil = Date.now() + 350;
        host.stepTemplate(swipe.dx < 0 ? 1 : -1);
      } else if (!swipe.active && host.getState().selectedStickerId !== null) {
        host.setState({ ...host.getState(), selectedStickerId: null });
        if (host.getState().editorTab === 'sticker') host.renderEditorTabPanel();
        host.scheduleCanvasRender({ skipPeeks: true });
      }
    };

    carousel.addEventListener('pointerup', finishGesture);
    carousel.addEventListener('pointercancel', finishGesture);
  }
}
