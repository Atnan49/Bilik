import type { ExportFormat, LayoutId } from './types';

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function buildExportFilename(
  layoutId: LayoutId,
  now = new Date(),
  format: ExportFormat = 'png',
  suffix = '',
): string {
  const datePart = `${now.getFullYear()}${pad2(now.getMonth() + 1)}${pad2(now.getDate())}`;
  const timePart = `${pad2(now.getHours())}${pad2(now.getMinutes())}${pad2(now.getSeconds())}`;
  const ext = format === 'jpeg' ? 'jpg' : 'png';
  const tag = suffix ? `-${suffix}` : '';
  return `bilik-${layoutId}${tag}-${datePart}-${timePart}.${ext}`;
}

export function canvasToImageBlob(
  canvas: HTMLCanvasElement,
  format: ExportFormat = 'png',
  quality = 0.94,
): Promise<Blob> {
  const mime = format === 'jpeg' ? 'image/jpeg' : 'image/png';
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error(`Gagal membuat file ${format === 'jpeg' ? 'JPG' : 'PNG'} dari kanvas.`));
          return;
        }
        resolve(blob);
      },
      mime,
      format === 'jpeg' ? quality : undefined,
    );
  });
}

export function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return canvasToImageBlob(canvas, 'png');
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

export function canUseWebShareFiles(mimeType = 'image/png'): boolean {
  if (
    typeof navigator === 'undefined' ||
    typeof navigator.share !== 'function' ||
    typeof navigator.canShare !== 'function' ||
    typeof File === 'undefined'
  ) {
    return false;
  }
  try {
    const ext = mimeType === 'image/jpeg' ? 'jpg' : 'png';
    const probe = new File([new Uint8Array(1)], `probe.${ext}`, { type: mimeType });
    return navigator.canShare({ files: [probe] });
  } catch {
    return false;
  }
}

export async function shareOrCopyImage(
  blobOrPromise: Blob | Promise<Blob>,
  filename: string,
  mimeType: 'image/png' | 'image/jpeg' = 'image/png',
  clipboardPngProvider?: () => Promise<Blob>,
): Promise<'shared' | 'copied' | 'cancelled' | 'unsupported'> {
  if (canUseWebShareFiles(mimeType)) {
    try {
      const blob = await blobOrPromise;
      const file = new File([blob], filename, { type: mimeType });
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
      // Browsers standardize ClipboardItem image copy around image/png; Safari keeps gestures alive via Promise<Blob>.
      const pngPromise =
        mimeType === 'image/png'
          ? Promise.resolve(blobOrPromise)
          : clipboardPngProvider
            ? clipboardPngProvider()
            : Promise.resolve(blobOrPromise);
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': pngPromise })]);
      return 'copied';
    } catch {
      return 'unsupported';
    }
  }

  return 'unsupported';
}

export function shareOrCopyPng(
  blobOrPromise: Blob | Promise<Blob>,
  filename: string,
): Promise<'shared' | 'copied' | 'cancelled' | 'unsupported'> {
  return shareOrCopyImage(blobOrPromise, filename, 'image/png');
}
