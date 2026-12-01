import { describe, expect, it } from 'vitest';
import { buildExportFilename } from '../src/exporter';
import { MAX_UPLOAD_BYTES, validateImageFile } from '../src/media';

describe('media upload validation and export naming', () => {
  it('accepts standard browser images and iOS HEIC extension fallback', () => {
    expect(validateImageFile({ name: 'selfie.jpg', type: 'image/jpeg', size: 1024 })).toEqual({
      ok: true,
    });
    expect(validateImageFile({ name: 'photo.png', type: 'image/png', size: 2048 })).toEqual({
      ok: true,
    });
    expect(validateImageFile({ name: 'IMG_001.HEIC', type: '', size: 4096 })).toEqual({
      ok: true,
    });
  });

  it('rejects non-image files and files exceeding 20 MB with clear Indonesian messages', () => {
    const pdf = validateImageFile({ name: 'doc.pdf', type: 'application/pdf', size: 500 });
    expect(pdf.ok).toBe(false);
    if (!pdf.ok) expect(pdf.reason).toContain('gambar');

    const huge = validateImageFile({
      name: 'huge.jpg',
      type: 'image/jpeg',
      size: MAX_UPLOAD_BYTES + 1,
    });
    expect(huge.ok).toBe(false);
    if (!huge.ok) expect(huge.reason).toContain('20 MB');
  });

  it('formats deterministic timestamped PNG export filenames', () => {
    const date = new Date(2026, 11, 1, 18, 30, 5);
    expect(buildExportFilename('double-8', date)).toBe('bilik-double-8-20261201-183005.png');
    expect(buildExportFilename('single-3', date)).toBe('bilik-single-3-20261201-183005.png');
  });
});
