import type { LayoutId } from './types';

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function buildExportFilename(layoutId: LayoutId, now = new Date()): string {
  const datePart = `${now.getFullYear()}${pad2(now.getMonth() + 1)}${pad2(now.getDate())}`;
  const timePart = `${pad2(now.getHours())}${pad2(now.getMinutes())}${pad2(now.getSeconds())}`;
  return `bilik-${layoutId}-${datePart}-${timePart}.png`;
}

export function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error('Gagal membuat file PNG dari kanvas.'));
        return;
      }
      resolve(blob);
    }, 'image/png');
  });
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  // Keep URL alive 30s so iOS Safari download confirmation sheets never hit a revoked blob.
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

export function canUseWebShareFiles(): boolean {
  if (
    typeof navigator === 'undefined' ||
    typeof navigator.share !== 'function' ||
    typeof navigator.canShare !== 'function' ||
    typeof File === 'undefined'
  ) {
    return false;
  }
  try {
    const probe = new File([new Uint8Array(1)], 'probe.png', { type: 'image/png' });
    return navigator.canShare({ files: [probe] });
  } catch {
    return false;
  }
}

export async function shareOrCopyPng(
  blobOrPromise: Blob | Promise<Blob>,
  filename: string,
): Promise<'shared' | 'copied' | 'cancelled' | 'unsupported'> {
  if (canUseWebShareFiles()) {
    try {
      const blob = await blobOrPromise;
      const file = new File([blob], filename, { type: 'image/png' });
      await navigator.share({
        title: 'Bilik Foto',
        files: [file],
      });
      return 'shared';
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') {
        return 'cancelled';
      }
    }
  }

  if (
    typeof navigator !== 'undefined' &&
    navigator.clipboard &&
    typeof navigator.clipboard.write === 'function' &&
    typeof ClipboardItem !== 'undefined'
  ) {
    try {
      // Safari/WebKit preserves the user gesture when ClipboardItem receives a Promise<Blob>.
      await navigator.clipboard.write([
        new ClipboardItem({ 'image/png': Promise.resolve(blobOrPromise) }),
      ]);
      return 'copied';
    } catch {
      return 'unsupported';
    }
  }

  return 'unsupported';
}
