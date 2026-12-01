import type { CameraFacing, DecodedImage } from './types';

export type CameraErrorCode =
  | 'insecure-context'
  | 'unsupported'
  | 'permission-denied'
  | 'not-found'
  | 'in-use'
  | 'unknown';

export class CameraError extends Error {
  readonly code: CameraErrorCode;

  constructor(code: CameraErrorCode, message: string) {
    super(message);
    this.name = 'CameraError';
    this.code = code;
  }
}

function mapMediaError(err: unknown): CameraError {
  if (err instanceof CameraError) return err;
  const domErr = err as { name?: string };
  switch (domErr?.name) {
    case 'NotAllowedError':
    case 'PermissionDeniedError':
    case 'SecurityError':
      return new CameraError(
        'permission-denied',
        'Izin kamera ditolak. Aktifkan izin kamera di pengaturan browser atau gunakan Unggah Foto.',
      );
    case 'NotFoundError':
    case 'DevicesNotFoundError':
      return new CameraError(
        'not-found',
        'Kamera tidak ditemukan di perangkat ini. Kamu tetap bisa lanjut memakai Unggah Foto.',
      );
    case 'NotReadableError':
    case 'TrackStartError':
      return new CameraError(
        'in-use',
        'Kamera sedang dipakai aplikasi lain. Tutup aplikasi tersebut lalu coba lagi.',
      );
    default:
      return new CameraError(
        'unknown',
        'Kamera gagal dibuka. Coba muat ulang atau beralih ke mode Unggah Foto.',
      );
  }
}

function waitForVideoMetadata(videoEl: HTMLVideoElement): Promise<void> {
  if (videoEl.readyState >= 1) {
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    const onReady = () => {
      cleanup();
      resolve();
    };
    const onError = () => {
      cleanup();
      reject(new Error('Video stream error'));
    };
    const timer = window.setTimeout(() => {
      cleanup();
      resolve();
    }, 3000);
    const cleanup = () => {
      window.clearTimeout(timer);
      videoEl.removeEventListener('loadedmetadata', onReady);
      videoEl.removeEventListener('loadeddata', onReady);
      videoEl.removeEventListener('canplay', onReady);
      videoEl.removeEventListener('error', onError);
    };
    videoEl.addEventListener('loadedmetadata', onReady, { once: true });
    videoEl.addEventListener('loadeddata', onReady, { once: true });
    videoEl.addEventListener('canplay', onReady, { once: true });
    videoEl.addEventListener('error', onError, { once: true });
  });
}

export class CameraController {
  private stream: MediaStream | null = null;
  private audioCtx: AudioContext | null = null;
  private startSeq = 0;

  isActive(): boolean {
    return this.stream !== null && this.stream.active;
  }

  private stopStreamTracks(stream: MediaStream): void {
    for (const track of stream.getTracks()) {
      track.stop();
    }
  }

  async start(videoEl: HTMLVideoElement, facingMode: CameraFacing): Promise<void> {
    this.stop(videoEl);
    const seq = ++this.startSeq;

    if (typeof window !== 'undefined' && window.isSecureContext === false) {
      throw new CameraError(
        'insecure-context',
        'Akses kamera membutuhkan koneksi HTTPS yang aman. Gunakan Unggah Foto atau buka lewat HTTPS.',
      );
    }

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      throw new CameraError(
        'unsupported',
        'Browser ini tidak mendukung akses kamera langsung. Gunakan mode Unggah Foto.',
      );
    }

    // Mandatory iOS Safari inline playback attributes so video never hijacks fullscreen.
    videoEl.playsInline = true;
    videoEl.setAttribute('playsinline', '');
    videoEl.setAttribute('webkit-playsinline', '');
    videoEl.muted = true;
    videoEl.autoplay = true;

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: facingMode },
          width: { ideal: 1600 },
          height: { ideal: 1200 },
        },
        audio: false,
      });
    } catch (err) {
      if (seq !== this.startSeq) return;
      const name = (err as { name?: string })?.name;
      if (name === 'OverconstrainedError' || name === 'ConstraintNotSatisfiedError') {
        try {
          stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        } catch (fallbackErr) {
          if (seq !== this.startSeq) return;
          throw mapMediaError(fallbackErr);
        }
      } else {
        throw mapMediaError(err);
      }
    }

    if (seq !== this.startSeq) {
      this.stopStreamTracks(stream);
      return;
    }

    this.stream = stream;
    videoEl.srcObject = stream;

    try {
      await waitForVideoMetadata(videoEl);
      if (seq !== this.startSeq || this.stream !== stream) {
        this.stopStreamTracks(stream);
        return;
      }
      await videoEl.play();
      if (seq !== this.startSeq || this.stream !== stream) {
        this.stopStreamTracks(stream);
        return;
      }
    } catch (err) {
      if (this.stream === stream) {
        this.stop(videoEl);
      } else {
        this.stopStreamTracks(stream);
      }
      if (seq !== this.startSeq) return;
      throw mapMediaError(err);
    }
  }

  stop(videoEl?: HTMLVideoElement | null): void {
    this.startSeq += 1;
    if (this.stream) {
      this.stopStreamTracks(this.stream);
      this.stream = null;
    }
    if (videoEl) {
      videoEl.srcObject = null;
    }
  }

  async captureFrame(videoEl: HTMLVideoElement, mirror: boolean): Promise<DecodedImage> {
    const width = videoEl.videoWidth;
    const height = videoEl.videoHeight;
    if (width <= 0 || height <= 0) {
      throw new Error('Kamera belum siap memotret. Tunggu sebentar lalu coba lagi.');
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Kanvas browser tidak tersedia untuk menangkap foto.');
    }

    if (mirror) {
      ctx.translate(width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(videoEl, 0, 0, width, height);

    const previewUrl = await new Promise<string>((resolve) => {
      if (typeof canvas.toBlob === 'function') {
        canvas.toBlob(
          (blob) => {
            if (blob) {
              resolve(URL.createObjectURL(blob));
            } else {
              resolve(canvas.toDataURL('image/jpeg', 0.85));
            }
          },
          'image/jpeg',
          0.85,
        );
      } else {
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      }
    });

    let closed = false;
    const revokePreview = () => {
      if (previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(previewUrl);
      }
    };

    if (typeof createImageBitmap === 'function') {
      try {
        const bitmap = await createImageBitmap(canvas);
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
        // Fall through to canvas-backed source if createImageBitmap fails.
      }
    }

    return {
      source: canvas,
      width,
      height,
      previewUrl,
      close: () => {
        if (closed) return;
        closed = true;
        revokePreview();
      },
    };
  }

  playShutterSound(): void {
    try {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return;
      if (!this.audioCtx) {
        this.audioCtx = new AudioCtor();
      }
      const ctx = this.audioCtx;
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(920, now);
      osc.frequency.exponentialRampToValueAtTime(160, now + 0.045);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.055);
    } catch {
      // Audio playback is optional and may be blocked on muted iOS devices.
    }
  }
}
