import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BilikApp } from '../src/app';
import type { CameraController } from '../src/camera';
import type { DecodedImage } from '../src/types';

function makeMockDecodedImage(label: string): DecodedImage {
  const c = document.createElement('canvas');
  c.width = 400;
  c.height = 300;
  return {
    source: c,
    width: 400,
    height: 300,
    previewUrl: `data:image/png;base64,${label}`,
    close: vi.fn(),
  };
}

describe('BilikApp 3-step integration', () => {
  let root: HTMLDivElement;
  let app: BilikApp | null = null;

  beforeEach(() => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    document.body.innerHTML = '';
    document.body.className = '';
    root = document.createElement('div');
    root.id = 'app';
    document.body.appendChild(root);
  });

  afterEach(() => {
    app?.destroy();
    app = null;
    vi.restoreAllMocks();
  });

  it('renders the landing page first, previews all 16 templates, and transitions cleanly into Step 1', () => {
    app = new BilikApp(root, {
      decodeFile: async (f) => makeMockDecodedImage(f.name),
    });
    app.mount();

    expect(root.querySelector('[data-landing-hero]')).not.toBeNull();
    expect(root.querySelector('[data-kinetic-bilik]')).not.toBeNull();
    expect(root.querySelectorAll('[data-landing-spread-item]')).toHaveLength(5);

    const templatePills = root.querySelectorAll<HTMLButtonElement>('[data-landing-template]');
    expect(templatePills).toHaveLength(16);
    expect(root.querySelectorAll<HTMLButtonElement>('[data-landing-layout]')).toHaveLength(3);

    // Selecting Grid 2x2 + Roll Film 35mm on the landing Atelier and clicking "Pakai Bingkai Ini" carries both into Step 1.
    root.querySelector<HTMLButtonElement>('[data-landing-layout="grid-2x2"]')?.click();
    root.querySelector<HTMLButtonElement>('[data-landing-template="film-35mm"]')?.click();
    root.querySelector<HTMLButtonElement>('[data-action="use-landing-template"]')?.click();

    expect(app.getState().step).toBe('layout');
    expect(app.getState().templateId).toBe('film-35mm');
    expect(app.getState().layoutId).toBe('grid-2x2');

    const cards = root.querySelectorAll<HTMLButtonElement>('[data-layout-id]');
    expect(cards).toHaveLength(6);

    const active = root.querySelector<HTMLButtonElement>('[data-layout-id="grid-2x2"]');
    expect(active?.getAttribute('aria-pressed')).toBe('true');

    const single3 = root.querySelector<HTMLButtonElement>('[data-layout-id="single-3"]');
    single3?.focus();
    single3?.click();

    const updatedSingle3 = root.querySelector<HTMLButtonElement>('[data-layout-id="single-3"]');
    expect(updatedSingle3?.getAttribute('aria-pressed')).toBe('true');
    expect(document.activeElement).toBe(updatedSingle3);
    const mobileCta = root.querySelector<HTMLButtonElement>('[data-action="open-camera-mobile"]');
    expect(mobileCta?.textContent).toContain('3 Foto');

    // Brand button returns cleanly to landing page.
    root.querySelector<HTMLButtonElement>('[data-action="go-landing"]')?.click();
    expect(app.getState().step).toBe('landing');
  });

  it('enters Step 2 Upload mode, handles valid + invalid + excess files, preserves photos on back, and opens Step 3', async () => {
    app = new BilikApp(root, {
      decodeFile: async (f) => makeMockDecodedImage(f.name),
    });
    app.mount();

    // Enter studio from landing page, pick 3-slot layout, and go to Upload mode.
    root.querySelector<HTMLButtonElement>('[data-action="start-studio"]')?.click();
    root.querySelector<HTMLButtonElement>('[data-layout-id="single-3"]')?.click();
    root.querySelector<HTMLButtonElement>('[data-action="open-upload"]')?.click();

    expect(document.body.classList.contains('theme-camera')).toBe(true);
    expect(root.querySelector('[data-upload-dropzone]')).not.toBeNull();

    const files = [
      new File(['a'], 'p1.jpg', { type: 'image/jpeg' }),
      new File(['b'], 'doc.pdf', { type: 'application/pdf' }),
      new File(['c'], 'p2.jpg', { type: 'image/jpeg' }),
      new File(['d'], 'p3.jpg', { type: 'image/jpeg' }),
      new File(['e'], 'p4.jpg', { type: 'image/jpeg' }),
    ];

    await app.handleUploadFiles(files);

    const feedback = root.querySelector('[data-upload-feedback]')?.textContent ?? '';
    expect(feedback).toContain('dilewati');

    const proceedBtn = root.querySelector<HTMLButtonElement>('[data-action="go-editor"]');
    expect(proceedBtn?.disabled).toBe(false);

    // Navigating back to Step 1 preserves the 3 captured photos.
    root.querySelector<HTMLButtonElement>('[data-action="back-layout"]')?.click();
    expect(document.body.classList.contains('theme-camera')).toBe(false);
    root.querySelector<HTMLButtonElement>('[data-action="open-upload"]')?.click();
    expect(root.querySelector<HTMLButtonElement>('[data-action="go-editor"]')?.disabled).toBe(
      false,
    );

    // Enter Step 3 editor and verify gesture-first live swipe carousel (trackpad wheel, touch/pointer drag, peek, Arrow keys).
    root.querySelector<HTMLButtonElement>('[data-action="go-editor"]')?.click();
    const carousel = root.querySelector<HTMLElement>('[data-frame-carousel]');
    expect(root.querySelector('canvas[data-preview-canvas]')).not.toBeNull();
    expect(root.querySelector('canvas[data-carousel-prev]')).not.toBeNull();
    expect(root.querySelector('canvas[data-carousel-next]')).not.toBeNull();
    expect(root.querySelector('.carousel-arrow-btn')).toBeNull();

    expect(app.getState().templateId).toBe('box-polka');

    // Two-finger laptop trackpad horizontal swipe (WheelEvent deltaX > 0) advances 1 frame, and inertia tail is gated.
    carousel?.dispatchEvent(
      new WheelEvent('wheel', { deltaX: 80, deltaY: 0, bubbles: true, cancelable: true }),
    );
    expect(app.getState().templateId).toBe('receipt-thermal');

    // Immediate inertial tail wheel event within cooldown must NOT skip a second frame.
    carousel?.dispatchEvent(
      new WheelEvent('wheel', { deltaX: 90, deltaY: 0, bubbles: true, cancelable: true }),
    );
    expect(app.getState().templateId).toBe('receipt-thermal');

    // Keyboard ArrowRight switches to the next frame when no sticker is selected.
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    expect(app.getState().templateId).toBe('y2k-aura');

    // Mobile 1-finger horizontal touch swipe advances cleanly without needing any button click.
    const makeTouchEvent = (type: string, x: number, y: number) => {
      const ev = new Event(type, { bubbles: true, cancelable: true }) as TouchEvent;
      const point = { identifier: 7, clientX: x, clientY: y } as Touch;
      Object.defineProperty(ev, 'touches', { value: type === 'touchend' ? [] : [point] });
      Object.defineProperty(ev, 'changedTouches', { value: [point] });
      return ev;
    };
    carousel?.dispatchEvent(makeTouchEvent('touchstart', 260, 200));
    carousel?.dispatchEvent(makeTouchEvent('touchmove', 170, 204));
    carousel?.dispatchEvent(makeTouchEvent('touchend', 170, 204));
    expect(app.getState().templateId).toBe('film-35mm');

    // Vertical touch scroll must yield to page scroll and NOT switch frames.
    carousel?.dispatchEvent(makeTouchEvent('touchstart', 200, 120));
    carousel?.dispatchEvent(makeTouchEvent('touchmove', 206, 220));
    carousel?.dispatchEvent(makeTouchEvent('touchend', 206, 220));
    expect(app.getState().templateId).toBe('film-35mm');

    // Tapping the left peeking strip (after swipe cooldown) steps backward cleanly.
    const nowSpy = vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 500);
    root.querySelector<HTMLElement>('[data-carousel-peek="prev"]')?.click();
    nowSpy.mockRestore();
    expect(app.getState().templateId).toBe('y2k-aura');
  });

  it('switches Step 3 inspector tabs and supports emoji stickers by category, custom input, and Arrow nudge', async () => {
    app = new BilikApp(root, {
      decodeFile: async (f) => makeMockDecodedImage(f.name),
    });
    app.mount();

    // Enter studio and pick double-4-twin so we also test twin mirror switch default ON.
    root.querySelector<HTMLButtonElement>('[data-action="start-studio"]')?.click();
    root.querySelector<HTMLButtonElement>('[data-layout-id="double-4-twin"]')?.click();
    root.querySelector<HTMLButtonElement>('[data-action="open-upload"]')?.click();

    await app.handleUploadFiles([
      new File(['1'], '1.jpg', { type: 'image/jpeg' }),
      new File(['2'], '2.jpg', { type: 'image/jpeg' }),
      new File(['3'], '3.jpg', { type: 'image/jpeg' }),
      new File(['4'], '4.jpg', { type: 'image/jpeg' }),
    ]);

    root.querySelector<HTMLButtonElement>('[data-action="go-editor"]')?.click();

    // Switch to Stiker tab.
    const stickerTab = root.querySelector<HTMLButtonElement>('[data-editor-tab="sticker"]');
    stickerTab?.click();

    const twinSwitch = root.querySelector<HTMLButtonElement>('[data-action="toggle-twin-mirror"]');
    expect(twinSwitch?.getAttribute('aria-checked')).toBe('true');

    // Emoji-focused picker: 5 category pills, 12 emojis visible per category, and zero vector color swatches.
    expect(root.querySelectorAll('[data-sticker-cat]')).toHaveLength(5);
    expect(root.querySelectorAll('[data-add-emoji]')).toHaveLength(12);
    expect(root.querySelector('[data-sticker-color]')).toBeNull();

    // Switch emoji category to Lucu and pick Mochi Cat emoji.
    root.querySelector<HTMLButtonElement>('[data-sticker-cat="lucu"]')?.click();
    expect(root.querySelector<HTMLButtonElement>('[data-add-emoji="🐱"]')).not.toBeNull();

    // Add a cute cat emoji sticker (default placement stays clear of middle title band).
    root.querySelector<HTMLButtonElement>('[data-add-emoji="🐱"]')?.click();
    expect(app.getState().stickers).toHaveLength(1);
    expect(app.getState().stickers[0]!.text).toBe('🐱');
    expect(app.getState().stickers[0]!.ny).toBeLessThan(0.44);
    const specPill = root.querySelector('.preview-spec-pill')?.textContent ?? '';
    expect(specPill.match(/1200/g)).toHaveLength(1);
    const beforeNx = app.getState().stickers[0]!.nx;

    // Nudge right with ArrowRight.
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    expect(app.getState().stickers[0]!.nx).toBeGreaterThan(beforeNx);

    // Add custom emoji/text sticker.
    const input = root.querySelector<HTMLInputElement>('[data-custom-sticker-input]')!;
    input.value = '💖';
    root.querySelector<HTMLFormElement>('[data-custom-sticker-form]')?.dispatchEvent(
      new Event('submit', { cancelable: true }),
    );
    expect(app.getState().stickers).toHaveLength(2);
    expect(app.getState().stickers[1]!.text).toBe('💖');

    // Clear all stickers.
    root.querySelector<HTMLButtonElement>('[data-action="clear-stickers"]')?.click();
    expect(app.getState().stickers).toHaveLength(0);
  });

  it('hides camera loading overlay, countdown ring, and empty slot bar once camera stream is ready', async () => {
    const mockCamera = {
      isActive: vi.fn(() => true),
      start: vi.fn(async () => {}),
      stop: vi.fn(),
      captureFrame: vi.fn(),
      playShutterSound: vi.fn(),
    } as unknown as CameraController;

    app = new BilikApp(root, {
      camera: mockCamera,
      decodeFile: async (f) => makeMockDecodedImage(f.name),
    });
    app.mount();

    root.querySelector<HTMLButtonElement>('[data-action="start-studio"]')?.click();
    root.querySelector<HTMLButtonElement>('[data-action="open-camera"]')?.click();
    await Promise.resolve();
    await Promise.resolve();

    const overlay = root.querySelector<HTMLElement>('[data-camera-overlay]');
    const countdown = root.querySelector<HTMLElement>('[data-countdown-ring]');
    const slotActions = root.querySelector<HTMLElement>('[data-slot-actions]');
    const shutter = root.querySelector<HTMLButtonElement>('[data-action="shutter-auto"]');

    expect(overlay?.hidden).toBe(true);
    expect(countdown?.hidden).toBe(true);
    expect(slotActions?.hidden).toBe(true);
    expect(shutter?.disabled).toBe(false);
  });
});
