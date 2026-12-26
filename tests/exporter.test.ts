import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildExportFilename,
  canUseWebShareFiles,
  canvasToImageBlob,
  downloadBlob,
  shareOrCopyImage,
  shareOrCopyPng,
} from '../src/exporter';

describe('exporter PNG/JPG, download, Web Share, and clipboard fallback', () => {
  const origShare = navigator.share;
  const origCanShare = navigator.canShare;
  const origClipboard = navigator.clipboard;
  const origClipboardItem = globalThis.ClipboardItem;

  afterEach(() => {
    Object.defineProperty(navigator, 'share', { value: origShare, configurable: true });
    Object.defineProperty(navigator, 'canShare', { value: origCanShare, configurable: true });
    Object.defineProperty(navigator, 'clipboard', { value: origClipboard, configurable: true });
    Object.defineProperty(globalThis, 'ClipboardItem', {
      value: origClipboardItem,
      configurable: true,
    });
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('builds deterministic filenames for png, jpg, and single-strip suffix', () => {
    const dt = new Date(2026, 11, 26, 9, 5, 7);
    expect(buildExportFilename('double-8', dt, 'png')).toBe('bilik-double-8-20261226-090507.png');
    expect(buildExportFilename('double-8', dt, 'jpeg')).toBe('bilik-double-8-20261226-090507.jpg');
    expect(buildExportFilename('double-8', dt, 'png', 'strip')).toBe(
      'bilik-double-8-strip-20261226-090507.png',
    );
  });

  it('encodes canvas blobs for PNG and JPEG and surfaces failure cleanly', async () => {
    const canvas = document.createElement('canvas');
    const pngBlob = new Blob(['png'], { type: 'image/png' });
    const jpgBlob = new Blob(['jpg'], { type: 'image/jpeg' });
    canvas.toBlob = vi.fn((cb, mime) => cb(mime === 'image/jpeg' ? jpgBlob : pngBlob));

    expect(await canvasToImageBlob(canvas, 'png')).toBe(pngBlob);
    expect(await canvasToImageBlob(canvas, 'jpeg', 0.9)).toBe(jpgBlob);

    canvas.toBlob = vi.fn((cb) => cb(null));
    await expect(canvasToImageBlob(canvas, 'jpeg')).rejects.toThrow('JPG');
  });

  it('triggers anchor download and revokes object URL after 30s iOS Safari grace period', () => {
    vi.useFakeTimers();
    const origCreate = URL.createObjectURL;
    const origRevoke = URL.revokeObjectURL;
    const createUrl = vi.fn(() => 'blob:bilik-test');
    const revokeUrl = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', { value: createUrl, configurable: true });
    Object.defineProperty(URL, 'revokeObjectURL', { value: revokeUrl, configurable: true });
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    try {
      downloadBlob(new Blob(['data'], { type: 'image/png' }), 'test.png');

      expect(createUrl).toHaveBeenCalledTimes(1);
      expect(clickSpy).toHaveBeenCalledTimes(1);
      expect(revokeUrl).not.toHaveBeenCalled();

      vi.advanceTimersByTime(30_000);
      expect(revokeUrl).toHaveBeenCalledWith('blob:bilik-test');
    } finally {
      Object.defineProperty(URL, 'createObjectURL', { value: origCreate, configurable: true });
      Object.defineProperty(URL, 'revokeObjectURL', { value: origRevoke, configurable: true });
    }
  });

  it('shares via Web Share API when supported and reports cancelled on AbortError', async () => {
    const shareFn = vi.fn(async () => {});
    Object.defineProperty(navigator, 'share', { value: shareFn, configurable: true });
    Object.defineProperty(navigator, 'canShare', { value: vi.fn(() => true), configurable: true });

    expect(canUseWebShareFiles('image/png')).toBe(true);
    const res = await shareOrCopyPng(new Blob(['x'], { type: 'image/png' }), 'out.png');
    expect(res).toBe('shared');
    expect(shareFn).toHaveBeenCalledTimes(1);

    const abortErr = Object.assign(new Error('cancelled'), { name: 'AbortError' });
    Object.defineProperty(navigator, 'share', {
      value: vi.fn(async () => {
        throw abortErr;
      }),
      configurable: true,
    });
    expect(await shareOrCopyPng(new Blob(['x'], { type: 'image/png' }), 'out.png')).toBe(
      'cancelled',
    );
  });

  it('falls back to PNG clipboard write (even for JPEG exports) and returns unsupported when unavailable', async () => {
    Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
    Object.defineProperty(navigator, 'canShare', { value: undefined, configurable: true });

    const writeFn = vi.fn(async () => {});
    class FakeClipboardItem {
      readonly items: Record<string, Blob | Promise<Blob>>;
      constructor(items: Record<string, Blob | Promise<Blob>>) {
        this.items = items;
      }
    }
    Object.defineProperty(navigator, 'clipboard', {
      value: { write: writeFn },
      configurable: true,
    });
    Object.defineProperty(globalThis, 'ClipboardItem', {
      value: FakeClipboardItem,
      configurable: true,
    });

    const pngFallback = vi.fn(async () => new Blob(['png-bytes'], { type: 'image/png' }));
    const outcome = await shareOrCopyImage(
      new Blob(['jpg-bytes'], { type: 'image/jpeg' }),
      'out.jpg',
      'image/jpeg',
      pngFallback,
    );
    expect(outcome).toBe('copied');
    expect(pngFallback).toHaveBeenCalledTimes(1);
    expect(writeFn).toHaveBeenCalledTimes(1);

    Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });
    expect(await shareOrCopyPng(new Blob(['x'], { type: 'image/png' }), 'out.png')).toBe(
      'unsupported',
    );
  });
});
