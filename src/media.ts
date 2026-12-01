import type { DecodedImage, PhotoSlot } from './types';

export const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;

const IMAGE_EXTENSION_RE = /\.(jpe?g|png|webp|gif|avif|heic|heif)$/i;

export type FileValidationResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly reason: string };

export function validateImageFile(
  file: Pick<File, 'name' | 'type' | 'size'>,
): FileValidationResult {
  if (file.size <= 0) {
    return {
      ok: false,
      reason: 'File gambar kosong dan tidak bisa dimuat.',
    };
  }

  if (file.size > MAX_UPLOAD_BYTES) {
    return {
      ok: false,
      reason: 'Ukuran foto maksimal 20 MB per file.',
    };
  }

  const hasImageMime = file.type.toLowerCase().startsWith('image/');
  const hasImageExt = file.type === '' && IMAGE_EXTENSION_RE.test(file.name);

  if (!hasImageMime && !hasImageExt) {
    return {
      ok: false,
      reason: 'Format file tidak didukung. Pilih file gambar JPG, PNG, WebP, atau HEIC.',
    };
  }

  return { ok: true };
}

function loadHtmlImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Image decode error'));
    img.src = url;
  });
}

export async function decodeImageFile(file: File): Promise<DecodedImage> {
  const previewUrl = URL.createObjectURL(file);
  let closed = false;

  const revokePreview = () => {
    if (previewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(previewUrl);
    }
  };

  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
      if (bitmap.width <= 0 || bitmap.height <= 0) {
        bitmap.close();
        throw new Error('Zero-dimension bitmap');
      }
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        previewUrl,
        close: () => {
          if (closed) return;
          closed = true;
          bitmap.close();
          revokePreview();
        },
      };
    } catch {
      // Fallback directly to HTMLImageElement so EXIF orientation is preserved on older WebKit.
    }
  }

  try {
    const img = await loadHtmlImage(previewUrl);
    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;
    if (width <= 0 || height <= 0) {
      throw new Error('Zero-dimension image');
    }
    return {
      source: img,
      width,
      height,
      previewUrl,
      close: () => {
        if (closed) return;
        closed = true;
        revokePreview();
      },
    };
  } catch {
    revokePreview();
    throw new Error('Gagal membaca file gambar. Coba gunakan format JPG atau PNG.');
  }
}

export function disposePhotoSlot(slot: PhotoSlot | null | undefined): void {
  slot?.image.close();
}

export function disposePhotoSlots(slots: readonly (PhotoSlot | null)[]): void {
  for (const slot of slots) {
    slot?.image.close();
  }
}
