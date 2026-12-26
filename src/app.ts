import { CameraController, CameraError } from './camera';
import { CarouselGestureController } from './carousel-gestures';
import {
  buildExportFilename,
  canUseWebShareFiles,
  canvasToImageBlob,
  canvasToPngBlob,
  downloadBlob,
  shareOrCopyImage,
} from './exporter';
import { FILTERS } from './filters';
import { getCoverCropSlack, getLayout, LAYOUTS } from './layouts';
import { decodeImageFile, disposePhotoSlot, disposePhotoSlots, validateImageFile } from './media';
import {
  createDemoSampleStrip,
  renderBaseStripToCanvas,
  renderFilterThumbnail,
  renderScaledStripToCanvas,
  renderSingleStripSlice,
  renderStripToCanvas,
} from './renderer';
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
} from './state';
import { getEmojiStickersByCategory, STICKER_CATEGORIES } from './stickers';
import { getAdjacentTemplateIds, getTemplate, TEMPLATES } from './templates';
import type {
  AppState,
  CameraTimerSeconds,
  CaptureMode,
  DecodedImage,
  EditorTab,
  ExportFormat,
  FilterId,
  LayoutId,
  PhotoSlot,
  StepId,
  StickerCategoryId,
  TemplateId,
} from './types';
import { escapeHtml, type LandingViewState, renderLandingView } from './views/landing';

export interface BilikAppDeps {
  readonly decodeFile?: (file: File) => Promise<DecodedImage>;
  readonly camera?: CameraController;
}

type CameraUiState =
  | { readonly status: 'idle' }
  | { readonly status: 'loading' }
  | { readonly status: 'ready' }
  | { readonly status: 'error'; readonly title: string; readonly message: string };

const DEMO_TEMPLATE_BY_LAYOUT: Record<LayoutId, TemplateId> = {
  'double-8': 'box-polka',
  'double-4-twin': 'receipt-thermal',
  'single-4': 'film-35mm',
  'single-3': 'y2k-aura',
  'grid-2x2': 'magazine-cover',
  'grid-2x3': 'coquette-lace',
};

const EDITOR_TAB_ORDER: readonly EditorTab[] = ['frame', 'crop', 'filter', 'sticker'];
const MAX_DEMO_CACHE = 24;

function formatDateStamp(now = new Date()): string {
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yy = String(now.getFullYear()).slice(-2);
  return `${dd}.${mm}.${yy}`;
}

function getTimerLabel(seconds: CameraTimerSeconds): string {
  return seconds === 0 ? 'Langsung' : `${seconds} dtk`;
}

function getNextTimer(seconds: CameraTimerSeconds): CameraTimerSeconds {
  if (seconds === 3) return 5;
  if (seconds === 5) return 0;
  return 3;
}

let photoSeq = 0;

function makePhotoSlot(image: DecodedImage): PhotoSlot {
  photoSeq += 1;
  return {
    id: `photo-${photoSeq}-${Date.now().toString(36)}`,
    image,
    cropX: 0,
    cropY: 0,
  };
}

export class BilikApp {
  private readonly root: HTMLElement;
  private readonly camera: CameraController;
  private readonly decodeFile: (file: File) => Promise<DecodedImage>;
  private readonly gestures = new CarouselGestureController();

  private state: AppState = createInitialState();
  private cameraUi: CameraUiState = { status: 'idle' };
  private uploadFeedback: { text: string; isError: boolean } | null = null;
  private toastText = '';
  private toastTimer: number | null = null;

  private isSessionRunning = false;
  private sessionRunId = 0;
  private cameraReqId = 0;
  private uploadSeq = 0;
  private activeCountdown: number | null = null;
  private freezePreviewUrl: string | null = null;
  private isCapturingSingle = false;
  private isExporting = false;

  private swapSourceSlotIndex: number | null = null;
  private selectedCropSlotIndex = 0;
  private editorSwapSourceIndex: number | null = null;

  private rafRenderId: number | null = null;
  private pendingNeedsPeekRender = false;
  private peekCacheKey = '';
  private landingCleanup: (() => void) | null = null;
  private landingViewState: LandingViewState = {
    templateId: 'receipt-thermal',
    layoutId: 'double-8',
    motionPaused: false,
  };
  private stickerCategory: StickerCategoryId = 'populer';
  private demoCache = new Map<string, HTMLCanvasElement>();
  private filterThumbCache: { photoId: string; thumbs: Record<FilterId, string> } | null = null;
  private filteredSlotCache = new Map<string, HTMLCanvasElement>();
  private basePrintCache: { key: string; canvas: HTMLCanvasElement } | null = null;
  private singleSlotReplaceIndex: number | null = null;

  private readonly onKeyDownBound: (e: KeyboardEvent) => void;
  private readonly onVisibilityChangeBound: () => void;
  private readonly onPageHideBound: () => void;

  constructor(root: HTMLElement, deps: BilikAppDeps = {}) {
    this.root = root;
    this.camera = deps.camera ?? new CameraController();
    this.decodeFile = deps.decodeFile ?? decodeImageFile;

    this.onKeyDownBound = (e) => this.handleKeyDown(e);
    this.onVisibilityChangeBound = () => {
      if (document.visibilityState === 'hidden') {
        this.cancelRunningSession();
        this.stopCamera();
      } else if (
        document.visibilityState === 'visible' &&
        this.state.step === 'capture' &&
        this.state.captureMode === 'camera' &&
        this.cameraUi.status === 'idle'
      ) {
        void this.startCameraForCurrentView();
      }
    };
    this.onPageHideBound = () => {
      this.cancelRunningSession();
      this.stopCamera();
    };
  }

  getState(): AppState {
    return this.state;
  }

  mount(): void {
    window.addEventListener('keydown', this.onKeyDownBound);
    document.addEventListener('visibilitychange', this.onVisibilityChangeBound);
    window.addEventListener('pagehide', this.onPageHideBound);
    this.renderCurrentStep();
  }

  destroy(): void {
    this.uploadSeq += 1;
    this.cancelRunningSession();
    this.stopCamera();
    this.cleanupLanding();
    this.gestures.clear();
    if (this.rafRenderId !== null) {
      cancelAnimationFrame(this.rafRenderId);
      this.rafRenderId = null;
    }
    if (this.toastTimer !== null) {
      window.clearTimeout(this.toastTimer);
      this.toastTimer = null;
    }
    disposePhotoSlots(this.state.slots);
    this.filteredSlotCache.clear();
    this.demoCache.clear();
    window.removeEventListener('keydown', this.onKeyDownBound);
    document.removeEventListener('visibilitychange', this.onVisibilityChangeBound);
    window.removeEventListener('pagehide', this.onPageHideBound);
    document.body.classList.remove('theme-camera');
    this.root.innerHTML = '';
  }

  private evictFilteredCacheForSlot(slot: PhotoSlot | null | undefined): void {
    if (!slot) return;
    const prefix = `${slot.id}|`;
    for (const key of Array.from(this.filteredSlotCache.keys())) {
      if (key.startsWith(prefix)) {
        this.filteredSlotCache.delete(key);
      }
    }
  }

  private setThemeMeta(isDark: boolean): void {
    document.body.classList.toggle('theme-camera', isDark);
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (meta) {
      meta.content = isDark ? '#0A0A0C' : '#F4F3EF';
    }
  }

  private showToast(message: string): void {
    this.toastText = message;
    const el = this.root.querySelector<HTMLElement>('[data-toast]');
    if (el) {
      el.textContent = message;
      el.hidden = false;
    }
    if (this.toastTimer !== null) {
      window.clearTimeout(this.toastTimer);
    }
    this.toastTimer = window.setTimeout(() => {
      this.toastText = '';
      const current = this.root.querySelector<HTMLElement>('[data-toast]');
      if (current) {
        current.hidden = true;
      }
    }, 3200);
  }

  private getDemoCanvas(
    layoutId: LayoutId,
    templateId: TemplateId,
    scale: number,
  ): HTMLCanvasElement {
    const key = `${layoutId}:${templateId}:${scale}`;
    let cached = this.demoCache.get(key);
    if (!cached) {
      if (this.demoCache.size >= MAX_DEMO_CACHE) {
        const oldest = this.demoCache.keys().next().value;
        if (oldest) this.demoCache.delete(oldest);
      }
      cached = createDemoSampleStrip(layoutId, templateId, scale);
      this.demoCache.set(key, cached);
    }
    return cached;
  }

  private cloneDemoCanvas(
    layoutId: LayoutId,
    templateId: TemplateId,
    scale: number,
    className?: string,
  ): HTMLCanvasElement {
    const source = this.getDemoCanvas(layoutId, templateId, scale);
    const clone = document.createElement('canvas');
    clone.width = source.width;
    clone.height = source.height;
    clone.getContext('2d')?.drawImage(source, 0, 0);
    if (className) clone.className = className;
    return clone;
  }

  private goToStep(step: StepId, captureMode?: CaptureMode): void {
    if (step === 'editor' && !isReadyForEditor(this.state)) {
      this.showToast('Lengkapi semua slot foto terlebih dahulu sebelum ke Bingkai.');
      return;
    }

    if (this.state.step === 'capture' && step !== 'capture') {
      this.cancelRunningSession();
      this.stopCamera();
      this.swapSourceSlotIndex = null;
    }

    if (this.state.step === 'editor' && step !== 'editor') {
      this.gestures.clear();
      this.editorSwapSourceIndex = null;
      this.peekCacheKey = '';
    }

    if (step === 'editor') {
      this.selectedCropSlotIndex = Math.min(
        this.selectedCropSlotIndex,
        Math.max(0, this.state.slots.length - 1),
      );
      this.peekCacheKey = '';
    }

    this.uploadFeedback = null;
    this.state = {
      ...this.state,
      step,
      ...(captureMode ? { captureMode } : {}),
    };

    this.renderCurrentStep();

    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }

    if (step === 'capture' && this.state.captureMode === 'camera') {
      void this.startCameraForCurrentView();
    }
  }

  private setCaptureMode(mode: CaptureMode): void {
    if (this.state.captureMode === mode) return;
    this.cancelRunningSession();
    this.swapSourceSlotIndex = null;
    if (mode === 'upload') {
      this.stopCamera();
    }
    this.uploadFeedback = null;
    this.state = { ...this.state, captureMode: mode };
    this.renderCurrentStep();

    if (mode === 'camera') {
      void this.startCameraForCurrentView();
    }
  }

  private captureFocusSelector(): string | null {
    const active = document.activeElement;
    if (!(active instanceof HTMLElement) || !this.root.contains(active)) return null;
    const attrs = [
      'data-layout-id',
      'data-select-slot',
      'data-crop-slot',
      'data-template-id',
      'data-filter-id',
      'data-add-emoji',
      'data-sticker-cat',
      'data-export-format',
      'data-action',
      'data-editor-tab',
      'data-slot-op',
    ];
    for (const attr of attrs) {
      const val = active.getAttribute(attr);
      if (val !== null) {
        return `[${attr}="${val.replace(/"/g, '\\"')}"]`;
      }
    }
    return null;
  }

  private restoreFocusSelector(selector: string | null): void {
    if (!selector) return;
    const target = this.root.querySelector<HTMLElement>(selector);
    if (target && !target.hasAttribute('disabled')) {
      target.focus({ preventScroll: true });
    }
  }

  private handleSelectLayout(layoutId: LayoutId): void {
    if (this.state.layoutId === layoutId) return;
    const focusSel = this.captureFocusSelector();
    this.uploadSeq += 1;
    const { state: next, removedSlots } = selectLayout(this.state, layoutId);
    for (const removed of removedSlots) {
      this.evictFilteredCacheForSlot(removed);
    }
    disposePhotoSlots(removedSlots);
    this.basePrintCache = null;
    this.peekCacheKey = '';
    this.state = next;
    this.renderCurrentStep();
    this.restoreFocusSelector(focusSel);
  }

  private handleResetSession(): void {
    this.uploadSeq += 1;
    this.cancelRunningSession();
    this.stopCamera();
    this.swapSourceSlotIndex = null;
    this.editorSwapSourceIndex = null;
    this.selectedCropSlotIndex = 0;
    const { state: cleared, removedSlots } = clearAllSlots(this.state);
    disposePhotoSlots(removedSlots);
    this.filterThumbCache = null;
    this.filteredSlotCache.clear();
    this.basePrintCache = null;
    this.peekCacheKey = '';
    this.uploadFeedback = null;
    this.state = {
      ...clearStickers(cleared),
      step: 'layout',
      editorTab: 'frame',
    };
    this.renderCurrentStep();
    this.showToast('Sesi baru dimulai. Semua foto sebelumnya sudah dihapus.');
  }

  private cleanupLanding(): void {
    if (this.landingCleanup) {
      this.landingCleanup();
      this.landingCleanup = null;
    }
  }

  private renderCurrentStep(): void {
    this.cleanupLanding();
    const isCamera = this.state.step === 'capture';
    this.setThemeMeta(isCamera);

    if (this.state.step === 'landing') {
      this.landingCleanup = renderLandingView({
        root: this.root,
        viewState: this.landingViewState,
        renderToastHtml: () => this.renderToastHtml(),
        cloneDemoCanvas: (layoutId, templateId, scale, className) =>
          this.cloneDemoCanvas(layoutId, templateId, scale, className),
        clearDemoCache: () => this.demoCache.clear(),
        isLandingActive: () => this.state.step === 'landing',
        goToStep: (step, mode) => this.goToStep(step, mode),
        openStudioWithPreset: (layoutId, templateId) =>
          this.openStudioWithPreset(layoutId, templateId),
      });
    } else if (this.state.step === 'layout') {
      this.renderStep1();
    } else if (this.state.step === 'capture') {
      this.renderStep2();
    } else {
      this.renderStep3();
    }
  }

  private openStudioWithPreset(layoutId: LayoutId, templateId: TemplateId): void {
    this.uploadSeq += 1;
    const { state: nextLayout, removedSlots } = selectLayout(this.state, layoutId);
    for (const removed of removedSlots) {
      this.evictFilteredCacheForSlot(removed);
    }
    disposePhotoSlots(removedSlots);
    this.state = {
      ...nextLayout,
      templateId,
    };
    this.basePrintCache = null;
    this.peekCacheKey = '';
    this.goToStep('layout');
  }

  private renderStepperHtml(): string {
    const readyEditor = isReadyForEditor(this.state);
    return `
      <nav class="stepper" aria-label="Langkah pembuatan strip foto">
        <button type="button" class="stepper-btn" data-nav-step="layout" aria-current="${
          this.state.step === 'layout' ? 'step' : 'false'
        }">1. Pilih Layout</button>
        <button type="button" class="stepper-btn" data-nav-step="capture" aria-current="${
          this.state.step === 'capture' ? 'step' : 'false'
        }">2. Ambil Foto</button>
        <button type="button" class="stepper-btn" data-nav-step="editor" aria-current="${
          this.state.step === 'editor' ? 'step' : 'false'
        }" ${readyEditor ? '' : 'disabled'}>3. Bingkai &amp; Unduh</button>
      </nav>
    `;
  }

  private renderToastHtml(): string {
    return `<div class="toast-banner" role="status" aria-live="polite" data-toast ${
      this.toastText ? '' : 'hidden'
    }>${escapeHtml(this.toastText)}</div>`;
  }

  // ==================== STEP 1: PILIH LAYOUT ====================

  private renderStep1(): void {
    const selected = getLayout(this.state.layoutId);
    const filledCount = this.state.slots.filter((s) => s !== null).length;
    const readyForEditor = isReadyForEditor(this.state);

    const cardsHtml = LAYOUTS.map((layout, idx) => {
      const isSelected = layout.id === this.state.layoutId;
      const featuredClass = idx === 0 ? 'layout-card--featured' : '';
      const badgeText = isSelected
        ? `Terpilih${layout.featuredBadge ? ` / ${layout.featuredBadge}` : ''}`
        : (layout.featuredBadge ?? '');
      return `
        <button
          type="button"
          class="layout-card ${featuredClass}"
          data-layout-id="${layout.id}"
          aria-pressed="${isSelected}"
        >
          <div class="layout-card-thumb" data-demo-slot="${layout.id}" aria-hidden="true"></div>
          <div class="layout-card-body">
            ${badgeText ? `<span class="layout-card-badge">${escapeHtml(badgeText)}</span>` : ''}
            <h3 class="layout-card-title">${escapeHtml(layout.name)}</h3>
            <p class="layout-card-desc">${escapeHtml(layout.description)}</p>
            <div class="layout-card-meta">
              <span class="meta-chip">${layout.slotCount} Foto</span>
              <span class="meta-chip">${escapeHtml(layout.sizeLabel)}</span>
            </div>
          </div>
          ${isSelected ? '<span class="layout-check" aria-hidden="true">&#10003;</span>' : ''}
        </button>
      `;
    }).join('');

    this.root.innerHTML = `
      <div class="bilik-shell bilik-shell--light bilik-view-enter">
        <div class="bilik-container">
          <header class="topbar">
            <div class="topbar-left">
              <button type="button" class="brand-home-btn" data-action="go-landing" aria-label="Kembali ke beranda Bilik">
                <span class="brand-wordmark">Bilik</span>
              </button>
              <span class="brand-domain">bilik.atnan.my.id</span>
            </div>
            ${this.renderStepperHtml()}
            <div class="topbar-right">
              <span class="privacy-badge">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <rect x="4" y="11" width="16" height="10" rx="2"></rect>
                  <path d="M8 11V7a4 4 0 0 1 8 0v4"></path>
                </svg>
                100% Lokal di Browser
              </span>
            </div>
          </header>

          <main class="layout-grid-page">
            <section class="hero-card" aria-label="Ringkasan Bilik Photobooth">
              <h1 class="hero-title">Strip fotobooth, langsung jadi di browser.</h1>
              <p class="hero-subtitle">
                Pilih format strip, potret lewat kamera atau unggah dari galeri, hias dengan bingkai dan stiker, lalu unduh cetak 4R 300 DPI tanpa foto keluar dari perangkatmu.
              </p>
              <div class="hero-fan-stage" aria-hidden="true">
                <div class="hero-fan-stack" data-hero-fan></div>
              </div>
              <p class="hero-spec-foot">
                Siap cetak 4R (10 x 15 cm) / ${selected.canvasWidth} x ${selected.canvasHeight} px / PNG 300 DPI
              </p>
            </section>

            <section class="layout-picker-col" aria-label="Pilihan format strip">
              <div class="section-heading-row">
                <h2 class="section-heading">Pilih Format Strip</h2>
                <span class="section-selected-label">
                  ${escapeHtml(selected.name)} dipilih${filledCount > 0 ? ` (${filledCount} foto tersimpan)` : ''}
                </span>
              </div>

              <div class="layout-cards-grid">
                ${cardsHtml}
              </div>

              <div class="layout-action-bar">
                <div class="layout-action-copy">
                  <p class="layout-action-name">${escapeHtml(selected.name)}</p>
                  <p class="layout-action-sub">Kamera langsung dan unggah galeri tersedia di langkah berikutnya.</p>
                </div>
                <div class="layout-action-btns">
                  ${
                    readyForEditor
                      ? '<button type="button" class="btn btn-secondary" data-action="jump-editor">Ke Bingkai</button>'
                      : ''
                  }
                  <button type="button" class="btn btn-secondary" data-action="open-upload">Unggah Saja</button>
                  <button type="button" class="btn btn-primary" data-action="open-camera">
                    Buka Kamera (${selected.slotCount} Foto)
                  </button>
                </div>
              </div>
            </section>
          </main>
        </div>

        <div class="mobile-dock" role="region" aria-label="Lanjut mengambil foto">
          <button type="button" class="btn btn-primary" data-action="open-camera-mobile">
            Buka Kamera (${selected.slotCount} Foto)
          </button>
          <div class="mobile-dock-links">
            <button type="button" class="mobile-dock-secondary" data-action="open-upload-mobile">
              Atau unggah foto dari galeri
            </button>
            ${
              readyForEditor
                ? '<button type="button" class="mobile-dock-secondary mobile-dock-secondary--accent" data-action="jump-editor-mobile">Lanjut ke Bingkai &amp; Unduh</button>'
                : ''
            }
          </div>
        </div>
        ${this.renderToastHtml()}
      </div>
    `;

    const heroFan = this.root.querySelector<HTMLElement>('[data-hero-fan]');
    if (heroFan) {
      const backDemo = this.cloneDemoCanvas(
        'single-4',
        'film-35mm',
        0.24,
        'hero-demo-strip hero-demo-strip--back',
      );
      const frontDemo = this.cloneDemoCanvas(
        selected.id,
        DEMO_TEMPLATE_BY_LAYOUT[selected.id],
        0.24,
        'hero-demo-strip hero-demo-strip--front',
      );
      heroFan.append(backDemo, frontDemo);
    }

    for (const layout of LAYOUTS) {
      const holder = this.root.querySelector<HTMLElement>(`[data-demo-slot="${layout.id}"]`);
      if (!holder) continue;
      holder.appendChild(
        this.cloneDemoCanvas(layout.id, DEMO_TEMPLATE_BY_LAYOUT[layout.id], 0.16),
      );
    }

    this.bindSharedNav();

    this.root.querySelectorAll<HTMLButtonElement>('[data-layout-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.layoutId as LayoutId | undefined;
        if (id) this.handleSelectLayout(id);
      });
    });

    this.root
      .querySelectorAll<HTMLButtonElement>(
        '[data-action="open-camera"], [data-action="open-camera-mobile"]',
      )
      .forEach((btn) => btn.addEventListener('click', () => this.goToStep('capture', 'camera')));

    this.root
      .querySelectorAll<HTMLButtonElement>(
        '[data-action="open-upload"], [data-action="open-upload-mobile"]',
      )
      .forEach((btn) => btn.addEventListener('click', () => this.goToStep('capture', 'upload')));

    this.root
      .querySelectorAll<HTMLButtonElement>(
        '[data-action="jump-editor"], [data-action="jump-editor-mobile"]',
      )
      .forEach((btn) => btn.addEventListener('click', () => this.goToStep('editor')));
  }

  // ==================== STEP 2: BILIK KAMERA & UNGGAH ====================

  private renderStep2(): void {
    const layout = getLayout(this.state.layoutId);
    const isCameraMode = this.state.captureMode === 'camera';

    this.root.innerHTML = `
      <div class="bilik-shell bilik-shell--dark bilik-view-enter">
        <div class="bilik-container">
          <header class="topbar">
            <div class="topbar-left">
              <button type="button" class="back-pill back-pill--dark" data-action="back-layout">
                &lsaquo; Layout
              </button>
            </div>

            <div class="mode-switch-dark" role="group" aria-label="Pilih sumber foto">
              <button
                type="button"
                class="mode-switch-btn"
                data-capture-mode="camera"
                aria-pressed="${isCameraMode}"
              >Kamera</button>
              <button
                type="button"
                class="mode-switch-btn"
                data-capture-mode="upload"
                aria-pressed="${!isCameraMode}"
              >Unggah Foto</button>
            </div>

            <div class="topbar-right">
              <span class="camera-step-label">Langkah 2 dari 3 / Ambil Foto</span>
            </div>
          </header>

          <main class="camera-grid">
            <section class="cam-stage-card" aria-label="${
              isCameraMode ? 'Pratinjau kamera langsung' : 'Unggah foto dari galeri'
            }">
              <h1 class="sr-only">${
                isCameraMode ? 'Bilik Kamera' : 'Unggah Foto dari Galeri'
              }</h1>

              ${
                isCameraMode
                  ? `
                    <div class="viewfinder-shell">
                      <div class="viewfinder-frame" style="--slot-aspect: ${layout.slotAspect}">
                        <video
                          class="viewfinder-video ${
                            this.state.mirror ? 'viewfinder-video--mirror' : ''
                          }"
                          data-camera-video
                          playsinline
                          webkit-playsinline
                          muted
                          autoplay
                        ></video>
                        <div class="viewfinder-grid" aria-hidden="true"></div>
                        <div class="cam-hud-pill" data-cam-hud>
                          <span class="cam-rec-dot" aria-hidden="true"></span>
                          <span data-cam-hud-text></span>
                        </div>
                        <div class="countdown-ring" data-countdown-ring hidden aria-live="assertive"></div>
                        <img class="freeze-overlay" data-freeze-img alt="Hasil jepretan sementara" hidden />
                        <div class="camera-status-overlay" data-camera-overlay hidden>
                          <p class="camera-status-title" data-camera-status-title></p>
                          <p class="camera-status-desc" data-camera-status-desc></p>
                          <div class="camera-status-actions">
                            <button type="button" class="btn btn-primary" data-action="switch-to-upload">
                              Unggah dari Galeri
                            </button>
                            <button type="button" class="btn btn-dark" data-action="retry-camera">
                              Coba Buka Kamera Lagi
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div class="cam-controls-bar">
                      <div class="cam-pill-group">
                        <button type="button" class="cam-opt-pill" data-action="cycle-timer" aria-pressed="${
                          this.state.timerSeconds > 0
                        }">Timer: ${getTimerLabel(this.state.timerSeconds)}</button>
                        <button type="button" class="cam-opt-pill" data-action="toggle-mirror" aria-pressed="${
                          this.state.mirror
                        }">Mirror</button>
                        <button type="button" class="cam-opt-pill" data-action="toggle-flash" aria-pressed="${
                          this.state.flashEnabled
                        }">Flash</button>
                        <button type="button" class="cam-opt-pill" data-action="flip-camera" aria-label="Ganti kamera depan atau belakang">Balik</button>
                      </div>

                      <div class="shutter-col">
                        <button
                          type="button"
                          class="shutter-btn"
                          data-action="shutter-auto"
                          aria-label="Mulai sesi otomatis"
                        >
                          <span class="shutter-disc"></span>
                        </button>
                        <span class="shutter-caption" data-shutter-caption></span>
                      </div>

                      <div class="cam-pill-group cam-pill-group--right">
                        <button type="button" class="cam-opt-pill" data-action="snap-single">Jepret 1 Slot</button>
                        <button type="button" class="cam-opt-pill" data-action="upload-active-slot">Unggah Slot</button>
                      </div>
                    </div>
                  `
                  : `
                    <div class="upload-zone" data-upload-dropzone>
                      <svg width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                        <polyline points="17 8 12 3 7 8"></polyline>
                        <line x1="12" y1="3" x2="12" y2="15"></line>
                      </svg>
                      <h2 class="upload-zone-title">Seret dan lepas foto ke sini</h2>
                      <p class="upload-zone-desc">
                        Pilih beberapa foto sekaligus dari galeri (JPG, PNG, WebP, atau HEIC, maksimal 20 MB per file). Foto diproses 100% lokal di perangkatmu.
                      </p>
                      <button type="button" class="btn btn-primary" data-action="trigger-batch-upload">
                        Pilih Foto dari Galeri
                      </button>
                      <div class="upload-feedback" data-upload-feedback hidden role="status" aria-live="polite"></div>
                    </div>
                  `
              }
            </section>

            <aside class="cam-tray-card" aria-label="Daftar slot foto">
              <div class="tray-header">
                <h2 class="tray-title">${escapeHtml(layout.shortLabel)}</h2>
                <span class="tray-count-pill" data-tray-count></span>
              </div>
              <p class="tray-hint" data-tray-hint>Ketuk slot untuk memilih, mengulang, menukar, atau mengganti foto.</p>

              <div class="slot-grid" data-slot-grid></div>
              <div class="slot-action-panel" data-slot-actions hidden></div>

              <div class="tray-footer">
                <button type="button" class="btn btn-primary" data-action="go-editor" disabled></button>
                <button type="button" class="btn-ghost-dark" data-action="clear-all-slots">
                  Hapus semua foto &amp; mulai ulang
                </button>
              </div>
            </aside>
          </main>
        </div>

        <input type="file" accept="image/*" multiple hidden data-batch-file-input />
        <input type="file" accept="image/*" hidden data-single-file-input />
        <div class="flash-overlay" data-flash-overlay aria-hidden="true"></div>
        ${this.renderToastHtml()}
      </div>
    `;

    this.bindStep2Events();
    this.syncCameraUi();
    this.renderSlotTray();
    this.syncUploadFeedbackUi();
  }

  private bindStep2Events(): void {
    this.root
      .querySelector<HTMLButtonElement>('[data-action="back-layout"]')
      ?.addEventListener('click', () => this.goToStep('layout'));

    this.root.querySelectorAll<HTMLButtonElement>('[data-capture-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.captureMode as CaptureMode | undefined;
        if (mode) this.setCaptureMode(mode);
      });
    });

    this.root
      .querySelector<HTMLButtonElement>('[data-action="switch-to-upload"]')
      ?.addEventListener('click', () => this.setCaptureMode('upload'));

    this.root
      .querySelector<HTMLButtonElement>('[data-action="retry-camera"]')
      ?.addEventListener('click', () => void this.startCameraForCurrentView());

    this.root
      .querySelector<HTMLButtonElement>('[data-action="cycle-timer"]')
      ?.addEventListener('click', () => {
        this.state = { ...this.state, timerSeconds: getNextTimer(this.state.timerSeconds) };
        this.syncCameraUi();
      });

    this.root
      .querySelector<HTMLButtonElement>('[data-action="toggle-mirror"]')
      ?.addEventListener('click', () => {
        this.state = { ...this.state, mirror: !this.state.mirror };
        this.syncCameraUi();
      });

    this.root
      .querySelector<HTMLButtonElement>('[data-action="toggle-flash"]')
      ?.addEventListener('click', () => {
        this.state = { ...this.state, flashEnabled: !this.state.flashEnabled };
        this.syncCameraUi();
      });

    this.root
      .querySelector<HTMLButtonElement>('[data-action="flip-camera"]')
      ?.addEventListener('click', () => {
        this.cancelRunningSession();
        const nextFacing = this.state.facingMode === 'user' ? 'environment' : 'user';
        this.state = {
          ...this.state,
          facingMode: nextFacing,
          mirror: nextFacing === 'user',
        };
        this.syncCameraUi();
        void this.startCameraForCurrentView();
      });

    this.root
      .querySelector<HTMLButtonElement>('[data-action="shutter-auto"]')
      ?.addEventListener('click', () => {
        if (this.isSessionRunning) {
          this.cancelRunningSession();
          this.showToast('Sesi foto otomatis dibatalkan.');
          return;
        }
        void this.runAutoSession();
      });

    this.root
      .querySelector<HTMLButtonElement>('[data-action="snap-single"]')
      ?.addEventListener('click', () => void this.captureSingleSlot(true));

    const batchInput = this.root.querySelector<HTMLInputElement>('[data-batch-file-input]');
    const singleInput = this.root.querySelector<HTMLInputElement>('[data-single-file-input]');

    this.root
      .querySelector<HTMLButtonElement>('[data-action="upload-active-slot"]')
      ?.addEventListener('click', () => {
        this.singleSlotReplaceIndex = this.state.activeSlotIndex;
        singleInput?.click();
      });

    this.root
      .querySelector<HTMLButtonElement>('[data-action="trigger-batch-upload"]')
      ?.addEventListener('click', () => batchInput?.click());

    batchInput?.addEventListener('change', () => {
      if (batchInput.files && batchInput.files.length > 0) {
        void this.handleUploadFiles(Array.from(batchInput.files));
      }
      batchInput.value = '';
    });

    singleInput?.addEventListener('change', () => {
      const targetIdx = this.singleSlotReplaceIndex ?? this.state.activeSlotIndex;
      this.singleSlotReplaceIndex = null;
      const file = singleInput.files?.[0];
      if (file) {
        void this.handleReplaceSingleSlot(targetIdx, file);
      }
      singleInput.value = '';
    });

    const dropzone = this.root.querySelector<HTMLElement>('[data-upload-dropzone]');
    if (dropzone) {
      dropzone.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropzone.classList.add('upload-zone--dragover');
      });
      dropzone.addEventListener('dragleave', () => {
        dropzone.classList.remove('upload-zone--dragover');
      });
      dropzone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropzone.classList.remove('upload-zone--dragover');
        const files = Array.from(e.dataTransfer?.files ?? []);
        if (files.length > 0) {
          void this.handleUploadFiles(files);
        }
      });
    }

    this.root
      .querySelector<HTMLButtonElement>('[data-action="go-editor"]')
      ?.addEventListener('click', () => this.goToStep('editor'));

    this.root
      .querySelector<HTMLButtonElement>('[data-action="clear-all-slots"]')
      ?.addEventListener('click', () => {
        this.uploadSeq += 1;
        this.cancelRunningSession();
        this.swapSourceSlotIndex = null;
        const { state: cleared, removedSlots } = clearAllSlots(this.state);
        disposePhotoSlots(removedSlots);
        this.filterThumbCache = null;
        this.filteredSlotCache.clear();
        this.basePrintCache = null;
        this.peekCacheKey = '';
        this.uploadFeedback = null;
        this.state = cleared;
        this.renderSlotTray();
        this.syncCameraUi();
        this.syncUploadFeedbackUi();
        this.showToast('Semua slot foto sudah dikosongkan.');
      });
  }

  private async startCameraForCurrentView(): Promise<void> {
    const videoEl = this.root.querySelector<HTMLVideoElement>('[data-camera-video]');
    if (
      !videoEl ||
      this.state.step !== 'capture' ||
      this.state.captureMode !== 'camera' ||
      document.hidden
    ) {
      return;
    }

    const reqId = ++this.cameraReqId;
    this.cameraUi = { status: 'loading' };
    this.syncCameraUi();

    try {
      await this.camera.start(videoEl, this.state.facingMode);
      if (
        reqId !== this.cameraReqId ||
        this.state.step !== 'capture' ||
        this.state.captureMode !== 'camera' ||
        document.hidden
      ) {
        this.camera.stop(videoEl);
        return;
      }
      this.cameraUi = { status: 'ready' };
    } catch (err) {
      if (
        reqId !== this.cameraReqId ||
        this.state.step !== 'capture' ||
        this.state.captureMode !== 'camera'
      ) {
        return;
      }
      const camErr = err instanceof CameraError ? err : null;
      const titleMap: Record<string, string> = {
        'permission-denied': 'Izin kamera belum aktif',
        'not-found': 'Kamera tidak terdeteksi',
        'insecure-context': 'Koneksi HTTPS diperlukan',
        'in-use': 'Kamera sedang dipakai',
      };
      this.cameraUi = {
        status: 'error',
        title: (camErr && titleMap[camErr.code]) || 'Kamera tidak bisa dibuka',
        message:
          camErr?.message ||
          'Browser tidak dapat mengakses kamera saat ini. Kamu tetap bisa lanjut memakai Unggah Foto.',
      };
    }

    this.syncCameraUi();
  }

  private stopCamera(): void {
    this.cameraReqId += 1;
    const videoEl = this.root.querySelector<HTMLVideoElement>('[data-camera-video]');
    this.camera.stop(videoEl);
    this.cameraUi = { status: 'idle' };
    this.syncCameraUi();
  }

  private syncCameraUi(): void {
    if (this.state.step !== 'capture' || this.state.captureMode !== 'camera') return;

    const layout = getLayout(this.state.layoutId);
    const remaining = this.state.slots.filter((s) => s === null).length;

    const videoEl = this.root.querySelector<HTMLVideoElement>('[data-camera-video]');
    if (videoEl) {
      videoEl.classList.toggle('viewfinder-video--mirror', this.state.mirror);
    }

    const hudText = this.root.querySelector<HTMLElement>('[data-cam-hud-text]');
    if (hudText) {
      hudText.textContent = `Slot ${this.state.activeSlotIndex + 1}/${
        layout.slotCount
      } / ${getTimerLabel(this.state.timerSeconds)} / Mirror ${
        this.state.mirror ? 'On' : 'Off'
      }`;
    }

    const timerBtn = this.root.querySelector<HTMLButtonElement>('[data-action="cycle-timer"]');
    if (timerBtn) {
      timerBtn.textContent = `Timer: ${getTimerLabel(this.state.timerSeconds)}`;
      timerBtn.setAttribute('aria-pressed', String(this.state.timerSeconds > 0));
      timerBtn.disabled = this.isSessionRunning;
    }

    const mirrorBtn = this.root.querySelector<HTMLButtonElement>('[data-action="toggle-mirror"]');
    if (mirrorBtn) {
      mirrorBtn.setAttribute('aria-pressed', String(this.state.mirror));
    }

    const flashBtn = this.root.querySelector<HTMLButtonElement>('[data-action="toggle-flash"]');
    if (flashBtn) {
      flashBtn.setAttribute('aria-pressed', String(this.state.flashEnabled));
    }

    const countdownEl = this.root.querySelector<HTMLElement>('[data-countdown-ring]');
    if (countdownEl) {
      if (this.activeCountdown !== null) {
        countdownEl.hidden = false;
        countdownEl.textContent = String(this.activeCountdown);
      } else {
        countdownEl.hidden = true;
      }
    }

    const freezeImg = this.root.querySelector<HTMLImageElement>('[data-freeze-img]');
    if (freezeImg) {
      if (this.freezePreviewUrl) {
        freezeImg.src = this.freezePreviewUrl;
        freezeImg.hidden = false;
      } else {
        freezeImg.hidden = true;
      }
    }

    const overlay = this.root.querySelector<HTMLElement>('[data-camera-overlay]');
    const overlayTitle = this.root.querySelector<HTMLElement>('[data-camera-status-title]');
    const overlayDesc = this.root.querySelector<HTMLElement>('[data-camera-status-desc]');
    const retryBtn = this.root.querySelector<HTMLButtonElement>('[data-action="retry-camera"]');

    if (overlay && overlayTitle && overlayDesc) {
      if (this.cameraUi.status === 'loading') {
        overlay.hidden = false;
        overlayTitle.textContent = 'Menghubungkan kamera...';
        overlayDesc.textContent =
          'Izinkan akses kamera saat browser meminta, atau beralih ke Unggah Foto kapan saja.';
        if (retryBtn) retryBtn.hidden = true;
      } else if (this.cameraUi.status === 'error') {
        overlay.hidden = false;
        overlayTitle.textContent = this.cameraUi.title;
        overlayDesc.textContent = this.cameraUi.message;
        if (retryBtn) retryBtn.hidden = false;
      } else {
        overlay.hidden = true;
      }
    }

    const canShoot = this.cameraUi.status === 'ready';
    const shutterBtn = this.root.querySelector<HTMLButtonElement>('[data-action="shutter-auto"]');
    const shutterCaption = this.root.querySelector<HTMLElement>('[data-shutter-caption]');
    const singleBtn = this.root.querySelector<HTMLButtonElement>('[data-action="snap-single"]');

    if (shutterBtn && shutterCaption) {
      shutterBtn.classList.toggle('shutter-btn--running', this.isSessionRunning);
      shutterBtn.disabled = !this.isSessionRunning && !canShoot;
      if (this.isSessionRunning) {
        shutterBtn.setAttribute('aria-label', 'Batalkan sesi foto otomatis');
        shutterCaption.textContent = 'Batalkan Sesi (Esc)';
      } else if (remaining > 0) {
        shutterBtn.setAttribute('aria-label', `Mulai sesi otomatis untuk ${remaining} slot kosong`);
        shutterCaption.textContent = `Mulai Sesi Otomatis (${remaining} sisa)`;
      } else {
        shutterBtn.setAttribute('aria-label', 'Ulangi slot aktif');
        shutterCaption.textContent = `Ulangi Slot ${this.state.activeSlotIndex + 1}`;
      }
    }

    if (singleBtn) {
      singleBtn.disabled = !canShoot || this.isSessionRunning || this.isCapturingSingle;
    }
  }

  private renderSlotTray(): void {
    const focusSel = this.captureFocusSelector();
    const layout = getLayout(this.state.layoutId);
    const filledCount = this.state.slots.filter((s) => s !== null).length;
    const remaining = layout.slotCount - filledCount;

    const countEl = this.root.querySelector<HTMLElement>('[data-tray-count]');
    if (countEl) {
      countEl.textContent = `${filledCount} / ${layout.slotCount}`;
    }

    const hintEl = this.root.querySelector<HTMLElement>('[data-tray-hint]');
    if (hintEl) {
      if (this.swapSourceSlotIndex !== null) {
        hintEl.textContent = `Pilih slot tujuan untuk ditukar dengan Slot ${
          this.swapSourceSlotIndex + 1
        } (Esc untuk batal).`;
        hintEl.classList.add('tray-hint--swap');
      } else {
        hintEl.textContent = 'Ketuk slot untuk memilih, mengulang, menukar, atau mengganti foto.';
        hintEl.classList.remove('tray-hint--swap');
      }
    }

    const grid = this.root.querySelector<HTMLElement>('[data-slot-grid]');
    if (grid) {
      grid.innerHTML = this.state.slots
        .map((slot, idx) => {
          const isActive = idx === this.state.activeSlotIndex;
          const isSwapSource = idx === this.swapSourceSlotIndex;
          const cls = [
            'slot-tile',
            slot ? 'slot-tile--filled' : '',
            isActive ? 'slot-tile--active' : '',
            isSwapSource ? 'slot-tile--swap-source' : '',
          ]
            .filter(Boolean)
            .join(' ');
          if (slot) {
            return `
              <button
                type="button"
                class="${cls}"
                data-select-slot="${idx}"
                aria-label="Slot ${idx + 1} terisi${
                  isSwapSource ? ', sedang dipilih untuk ditukar' : isActive ? ', sedang dipilih' : ''
                }"
              >
                <img class="slot-tile-img" src="${escapeHtml(slot.image.previewUrl)}" alt="Foto slot ${idx + 1}" />
                <span class="slot-badge ${isActive ? 'slot-badge--active' : ''}">${idx + 1}</span>
                <span class="slot-retake-tag">${isSwapSource ? 'Tukar' : 'Terisi'}</span>
              </button>
            `;
          }
          return `
            <button
              type="button"
              class="${cls}"
              data-select-slot="${idx}"
              aria-label="Slot ${idx + 1} kosong${isActive ? ', aktif' : ''}"
            >
              ${
                isActive
                  ? `<span class="slot-badge slot-badge--active">${idx + 1} Aktif</span>`
                  : ''
              }
              <span>${isActive ? 'Siap diambil' : `Slot ${idx + 1}`}</span>
            </button>
          `;
        })
        .join('');

      grid.querySelectorAll<HTMLButtonElement>('[data-select-slot]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const idx = Number(btn.dataset.selectSlot);
          if (Number.isNaN(idx)) return;

          if (this.swapSourceSlotIndex !== null) {
            const sourceIdx = this.swapSourceSlotIndex;
            this.swapSourceSlotIndex = null;
            if (sourceIdx !== idx) {
              this.state = swapSlotPhotos(this.state, sourceIdx, idx);
              this.basePrintCache = null;
              this.peekCacheKey = '';
              this.showToast(`Slot ${sourceIdx + 1} dan Slot ${idx + 1} ditukar.`);
            }
            this.renderSlotTray();
            this.syncCameraUi();
            return;
          }

          this.state = { ...this.state, activeSlotIndex: idx };
          this.renderSlotTray();
          this.syncCameraUi();
        });
      });
    }

    const actionPanel = this.root.querySelector<HTMLElement>('[data-slot-actions]');
    const activeSlot = this.state.slots[this.state.activeSlotIndex] ?? null;
    if (actionPanel) {
      if (activeSlot) {
        const isSwapping = this.swapSourceSlotIndex === this.state.activeSlotIndex;
        actionPanel.hidden = false;
        actionPanel.innerHTML = `
          <span class="slot-action-label">Slot ${this.state.activeSlotIndex + 1}</span>
          <div class="slot-action-btns">
            <button type="button" class="slot-mini-btn" data-slot-op="retake">Ulangi</button>
            <button type="button" class="slot-mini-btn" data-slot-op="replace">Ganti</button>
            <button type="button" class="slot-mini-btn ${
              isSwapping ? 'slot-mini-btn--active' : ''
            }" data-slot-op="swap" aria-pressed="${isSwapping}">${
              isSwapping ? 'Batal Tukar' : 'Tukar'
            }</button>
            <button type="button" class="slot-mini-btn slot-mini-btn--danger" data-slot-op="delete">Hapus</button>
          </div>
        `;
        actionPanel
          .querySelector<HTMLButtonElement>('[data-slot-op="retake"]')
          ?.addEventListener('click', () => {
            this.swapSourceSlotIndex = null;
            if (this.state.captureMode !== 'camera') {
              this.setCaptureMode('camera');
              this.showToast(
                `Slot ${this.state.activeSlotIndex + 1} dipilih. Tekan Ulangi atau Jepret 1 Slot saat kamera siap.`,
              );
              return;
            }
            if (this.cameraUi.status === 'ready') {
              void this.captureSingleSlot(true);
            } else {
              this.showToast('Kamera belum siap. Aktifkan kamera atau tekan Ganti.');
            }
          });
        actionPanel
          .querySelector<HTMLButtonElement>('[data-slot-op="replace"]')
          ?.addEventListener('click', () => {
            this.swapSourceSlotIndex = null;
            this.singleSlotReplaceIndex = this.state.activeSlotIndex;
            this.root.querySelector<HTMLInputElement>('[data-single-file-input]')?.click();
          });
        actionPanel
          .querySelector<HTMLButtonElement>('[data-slot-op="swap"]')
          ?.addEventListener('click', () => {
            this.swapSourceSlotIndex =
              this.swapSourceSlotIndex === this.state.activeSlotIndex
                ? null
                : this.state.activeSlotIndex;
            this.renderSlotTray();
          });
        actionPanel
          .querySelector<HTMLButtonElement>('[data-slot-op="delete"]')
          ?.addEventListener('click', () => {
            this.swapSourceSlotIndex = null;
            const { state: next, removed } = clearSlotPhoto(
              this.state,
              this.state.activeSlotIndex,
            );
            this.evictFilteredCacheForSlot(removed);
            disposePhotoSlot(removed);
            this.basePrintCache = null;
            this.peekCacheKey = '';
            this.state = next;
            this.renderSlotTray();
            this.syncCameraUi();
          });
      } else {
        actionPanel.hidden = true;
      }
    }

    const proceedBtn = this.root.querySelector<HTMLButtonElement>('[data-action="go-editor"]');
    if (proceedBtn) {
      const ready = remaining === 0;
      proceedBtn.disabled = !ready;
      proceedBtn.textContent = ready
        ? 'Lanjut ke Bingkai'
        : `Lanjut ke Bingkai (Lengkapi ${remaining} Foto)`;
    }
    this.restoreFocusSelector(focusSel);
  }

  private syncUploadFeedbackUi(): void {
    const el = this.root.querySelector<HTMLElement>('[data-upload-feedback]');
    if (!el) return;
    if (!this.uploadFeedback) {
      el.hidden = true;
      return;
    }
    el.hidden = false;
    el.textContent = this.uploadFeedback.text;
    el.classList.toggle('upload-feedback--error', this.uploadFeedback.isError);
  }

  private waitInterruptible(ms: number, runId: number): Promise<boolean> {
    return new Promise((resolve) => {
      window.setTimeout(() => {
        resolve(this.sessionRunId === runId && this.isSessionRunning);
      }, ms);
    });
  }

  private cancelRunningSession(): void {
    if (
      !this.isSessionRunning &&
      !this.isCapturingSingle &&
      this.activeCountdown === null &&
      !this.freezePreviewUrl
    ) {
      return;
    }
    this.sessionRunId += 1;
    this.isSessionRunning = false;
    this.isCapturingSingle = false;
    this.activeCountdown = null;
    this.freezePreviewUrl = null;
    this.syncCameraUi();
  }

  private triggerScreenFlash(): void {
    if (!this.state.flashEnabled) return;
    const el = this.root.querySelector<HTMLElement>('[data-flash-overlay]');
    if (!el) return;
    el.classList.add('flash-overlay--active');
    window.setTimeout(() => {
      el.classList.remove('flash-overlay--active');
    }, 220);
  }

  private async captureIntoActiveSlot(runId: number): Promise<boolean> {
    const videoEl = this.root.querySelector<HTMLVideoElement>('[data-camera-video]');
    if (!videoEl || this.cameraUi.status !== 'ready') return false;

    try {
      this.camera.playShutterSound();
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(14);
      }
      this.triggerScreenFlash();

      const decoded = await this.camera.captureFrame(videoEl, this.state.mirror);
      if (
        this.sessionRunId !== runId ||
        !this.isSessionRunning ||
        this.state.step !== 'capture' ||
        this.state.captureMode !== 'camera'
      ) {
        decoded.close();
        return false;
      }

      const photo = makePhotoSlot(decoded);
      const targetIndex = this.state.activeSlotIndex;
      const { state: next, replaced } = setSlotPhoto(this.state, targetIndex, photo);
      this.evictFilteredCacheForSlot(replaced);
      disposePhotoSlot(replaced);
      this.basePrintCache = null;
      this.peekCacheKey = '';
      this.state = next;
      this.freezePreviewUrl = photo.image.previewUrl;
      this.renderSlotTray();
      this.syncCameraUi();
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal mengambil foto dari kamera.';
      this.showToast(msg);
      return false;
    }
  }

  private async captureSingleSlot(immediateWhenZero: boolean): Promise<void> {
    if (this.isSessionRunning || this.isCapturingSingle || this.cameraUi.status !== 'ready') {
      return;
    }

    this.isCapturingSingle = true;
    const runId = ++this.sessionRunId;
    this.isSessionRunning = true;
    this.syncCameraUi();

    try {
      const delaySec = immediateWhenZero
        ? this.state.timerSeconds
        : Math.max(1, this.state.timerSeconds);
      for (let sec = delaySec; sec >= 1; sec -= 1) {
        this.activeCountdown = sec;
        this.syncCameraUi();
        const ok = await this.waitInterruptible(1000, runId);
        if (!ok) return;
      }
      this.activeCountdown = null;
      this.syncCameraUi();

      const captured = await this.captureIntoActiveSlot(runId);
      if (captured) {
        await this.waitInterruptible(600, runId);
      }
    } finally {
      if (this.sessionRunId === runId) {
        this.isSessionRunning = false;
        this.isCapturingSingle = false;
        this.activeCountdown = null;
        this.freezePreviewUrl = null;
      }
      this.syncCameraUi();
    }
  }

  private async runAutoSession(): Promise<void> {
    if (this.cameraUi.status !== 'ready') return;

    const firstEmpty = findNextEmptySlot(this.state.slots, this.state.activeSlotIndex);
    if (firstEmpty === -1) {
      await this.captureSingleSlot(false);
      return;
    }

    const runId = ++this.sessionRunId;
    this.isSessionRunning = true;
    this.state = { ...this.state, activeSlotIndex: firstEmpty };
    this.renderSlotTray();
    this.syncCameraUi();

    try {
      while (this.isSessionRunning && this.sessionRunId === runId) {
        const nextEmpty = findNextEmptySlot(this.state.slots, this.state.activeSlotIndex);
        if (nextEmpty === -1) break;

        this.state = { ...this.state, activeSlotIndex: nextEmpty };
        this.renderSlotTray();
        this.syncCameraUi();

        const stepDelayMs = getAutoSessionStepDelayMs(this.state.timerSeconds);
        if (this.state.timerSeconds === 0) {
          this.activeCountdown = 1;
          this.syncCameraUi();
          const ok = await this.waitInterruptible(stepDelayMs, runId);
          if (!ok) return;
        } else {
          for (let sec = this.state.timerSeconds; sec >= 1; sec -= 1) {
            this.activeCountdown = sec;
            this.syncCameraUi();
            const ok = await this.waitInterruptible(1000, runId);
            if (!ok) return;
          }
        }

        this.activeCountdown = null;
        this.syncCameraUi();

        const captured = await this.captureIntoActiveSlot(runId);
        if (!captured) break;

        const okAfterFreeze = await this.waitInterruptible(600, runId);
        if (!okAfterFreeze) return;
        this.freezePreviewUrl = null;
        this.syncCameraUi();
      }
    } finally {
      if (this.sessionRunId === runId) {
        this.isSessionRunning = false;
        this.activeCountdown = null;
        this.freezePreviewUrl = null;
        this.syncCameraUi();
        if (isReadyForEditor(this.state)) {
          this.showToast('Semua slot foto selesai! Tekan Lanjut ke Bingkai.');
        }
      }
    }
  }

  async handleUploadFiles(files: readonly File[]): Promise<void> {
    const seq = this.uploadSeq;
    let filled = 0;
    let skippedOverflow = 0;
    let rejectedCount = 0;
    let firstError = '';

    for (const file of files) {
      if (seq !== this.uploadSeq) return;
      const targetSlot = findNextEmptySlot(this.state.slots, this.state.activeSlotIndex);
      if (targetSlot === -1) {
        skippedOverflow += 1;
        continue;
      }

      const check = validateImageFile(file);
      if (!check.ok) {
        rejectedCount += 1;
        if (!firstError) firstError = `${file.name}: ${check.reason}`;
        continue;
      }

      try {
        const decoded = await this.decodeFile(file);
        if (seq !== this.uploadSeq) {
          decoded.close();
          return;
        }
        const photo = makePhotoSlot(decoded);
        const { state: next, replaced } = setSlotPhoto(this.state, targetSlot, photo);
        this.evictFilteredCacheForSlot(replaced);
        disposePhotoSlot(replaced);
        this.basePrintCache = null;
        this.peekCacheKey = '';
        this.state = next;
        filled += 1;
      } catch (err) {
        if (seq !== this.uploadSeq) return;
        rejectedCount += 1;
        if (!firstError) {
          firstError = `${file.name}: ${
            err instanceof Error ? err.message : 'Gagal membaca file gambar.'
          }`;
        }
      }
    }

    if (seq !== this.uploadSeq) return;

    const parts: string[] = [];
    if (filled > 0) parts.push(`${filled} foto berhasil ditambahkan.`);
    if (skippedOverflow > 0)
      parts.push(`${skippedOverflow} foto berlebih dilewati karena semua slot penuh.`);
    if (rejectedCount > 0) parts.push(`${rejectedCount} file ditolak (${firstError}).`);

    if (parts.length > 0) {
      const text = parts.join(' ');
      this.uploadFeedback = { text, isError: filled === 0 && rejectedCount > 0 };
      this.showToast(text);
    }

    this.renderSlotTray();
    this.syncCameraUi();
    this.syncUploadFeedbackUi();
  }

  private async handleReplaceSingleSlot(slotIndex: number, file: File): Promise<void> {
    const seq = this.uploadSeq;
    const check = validateImageFile(file);
    if (!check.ok) {
      this.uploadFeedback = { text: check.reason, isError: true };
      this.syncUploadFeedbackUi();
      this.showToast(check.reason);
      return;
    }

    try {
      const decoded = await this.decodeFile(file);
      if (seq !== this.uploadSeq) {
        decoded.close();
        return;
      }
      const photo = makePhotoSlot(decoded);
      const { state: next, replaced } = setSlotPhoto(this.state, slotIndex, photo);
      this.evictFilteredCacheForSlot(replaced);
      disposePhotoSlot(replaced);
      this.basePrintCache = null;
      this.peekCacheKey = '';
      this.state = next;
      this.renderSlotTray();
      this.syncCameraUi();
      this.showToast(`Foto pada Slot ${slotIndex + 1} berhasil diganti.`);
    } catch (err) {
      if (seq !== this.uploadSeq) return;
      const msg = err instanceof Error ? err.message : 'Gagal membaca file gambar.';
      this.uploadFeedback = { text: msg, isError: true };
      this.syncUploadFeedbackUi();
      this.showToast(msg);
    }
  }

  // ==================== STEP 3: BINGKAI, POSISI, FILTER, STIKER & UNDUH ====================

  private ensureFilterThumbnails(): Record<FilterId, string> {
    const firstPhoto = this.state.slots.find((s): s is PhotoSlot => s !== null);
    if (!firstPhoto) {
      return { original: '', flash: '', warm: '', bw: '' };
    }
    if (this.filterThumbCache && this.filterThumbCache.photoId === firstPhoto.id) {
      return this.filterThumbCache.thumbs;
    }

    const thumbs: Record<FilterId, string> = {
      original: '',
      flash: '',
      warm: '',
      bw: '',
    };

    for (const f of FILTERS) {
      try {
        thumbs[f.id] =
          renderFilterThumbnail(
            firstPhoto.image.source,
            firstPhoto.image.width,
            firstPhoto.image.height,
            f.id,
          ) || firstPhoto.image.previewUrl;
      } catch {
        thumbs[f.id] = firstPhoto.image.previewUrl;
      }
    }

    this.filterThumbCache = { photoId: firstPhoto.id, thumbs };
    return thumbs;
  }

  private renderStep3(): void {
    const layout = getLayout(this.state.layoutId);
    const activeTpl = getTemplate(this.state.templateId);
    const adj = getAdjacentTemplateIds(this.state.templateId);
    const canShare = canUseWebShareFiles();
    const stickerCount = this.state.stickers.length;
    const fmtLabel = this.state.exportFormat === 'jpeg' ? 'JPG' : 'PNG';

    this.root.innerHTML = `
      <div class="bilik-shell bilik-shell--light bilik-view-enter">
        <div class="bilik-container">
          <header class="topbar">
            <div class="topbar-left">
              <button type="button" class="back-pill" data-action="back-capture">
                &lsaquo; Ambil Foto
              </button>
            </div>
            ${this.renderStepperHtml()}
            <div class="topbar-right">
              <button type="button" class="brand-home-btn" data-action="go-landing" aria-label="Kembali ke beranda Bilik">
                <span class="brand-wordmark">Bilik</span>
              </button>
            </div>
          </header>

          <main class="editor-grid">
            <section class="preview-stage-card" aria-label="Pratinjau dan geser pilihan bingkai foto">
              <div class="preview-top-row">
                <span class="preview-spec-pill" data-export-spec-pill>
                  ${escapeHtml(layout.sizeLabel)} / ${fmtLabel} 300 DPI
                </span>
                <span class="preview-count-pill" data-carousel-counter>
                  ${adj.index + 1} / ${adj.total}
                </span>
              </div>

              <div
                class="frame-carousel-viewport"
                data-frame-carousel
                aria-label="Geser kanan atau kiri dengan jari atau trackpad untuk mengganti desain bingkai"
              >
                <div class="frame-carousel-track" data-carousel-track>
                  <div
                    role="button"
                    tabindex="0"
                    class="carousel-peek carousel-peek--prev"
                    data-carousel-peek="prev"
                    aria-label="Bingkai sebelumnya"
                  >
                    <canvas class="carousel-peek-canvas" data-carousel-prev aria-hidden="true"></canvas>
                  </div>

                  <div class="carousel-active-slot" data-carousel-active>
                    <canvas
                      class="preview-canvas ${
                        stickerCount > 0 ? 'preview-canvas--has-stickers' : ''
                      }"
                      data-preview-canvas
                      width="${layout.canvasWidth}"
                      height="${layout.canvasHeight}"
                      aria-label="Pratinjau hasil cetak photobooth dengan bingkai ${escapeHtml(activeTpl.name)}"
                    ></canvas>
                  </div>

                  <div
                    role="button"
                    tabindex="0"
                    class="carousel-peek carousel-peek--next"
                    data-carousel-peek="next"
                    aria-label="Bingkai berikutnya"
                  >
                    <canvas class="carousel-peek-canvas" data-carousel-next aria-hidden="true"></canvas>
                  </div>
                </div>
              </div>

              <div class="carousel-meta-bar">
                <div class="carousel-meta">
                  <strong class="carousel-tpl-title" data-carousel-title>${escapeHtml(activeTpl.name)}</strong>
                  <span class="carousel-tpl-sub" data-carousel-sub>${escapeHtml(activeTpl.subtitle)}</span>
                </div>
                <span class="carousel-gesture-cue" aria-hidden="true">
                  <span class="carousel-gesture-line"></span>
                  <span>Geser jari / trackpad</span>
                  <span class="carousel-gesture-line"></span>
                </span>
              </div>

              <p class="preview-caption" data-preview-caption>
                ${
                  stickerCount > 0
                    ? 'Geser stiker di atas foto, atau usap kanan/kiri dengan jari atau trackpad untuk ganti bingkai.'
                    : 'Usap kanan atau kiri pakai jari di HP maupun dua jari di trackpad laptop untuk mencoba 16 bingkai.'
                }
              </p>
            </section>

            <aside class="inspector-card" aria-label="Pengaturan bingkai, posisi foto, filter, dan stiker">
              <div class="inspector-header">
                <h1 class="inspector-title">Sesuaikan Bingkai</h1>
                <div class="inspector-tabs" role="tablist" aria-label="Kategori penyesuaian">
                  <button
                    type="button"
                    role="tab"
                    id="tab-frame"
                    aria-controls="inspector-tabpanel"
                    class="inspector-tab-btn"
                    data-editor-tab="frame"
                    aria-selected="${this.state.editorTab === 'frame'}"
                    tabindex="${this.state.editorTab === 'frame' ? '0' : '-1'}"
                  >Bingkai</button>
                  <button
                    type="button"
                    role="tab"
                    id="tab-crop"
                    aria-controls="inspector-tabpanel"
                    class="inspector-tab-btn"
                    data-editor-tab="crop"
                    aria-selected="${this.state.editorTab === 'crop'}"
                    tabindex="${this.state.editorTab === 'crop' ? '0' : '-1'}"
                  >Posisi</button>
                  <button
                    type="button"
                    role="tab"
                    id="tab-filter"
                    aria-controls="inspector-tabpanel"
                    class="inspector-tab-btn"
                    data-editor-tab="filter"
                    aria-selected="${this.state.editorTab === 'filter'}"
                    tabindex="${this.state.editorTab === 'filter' ? '0' : '-1'}"
                  >Filter</button>
                  <button
                    type="button"
                    role="tab"
                    id="tab-sticker"
                    aria-controls="inspector-tabpanel"
                    class="inspector-tab-btn"
                    data-editor-tab="sticker"
                    aria-selected="${this.state.editorTab === 'sticker'}"
                    tabindex="${this.state.editorTab === 'sticker' ? '0' : '-1'}"
                  >${stickerCount > 0 ? `Stiker (${stickerCount})` : 'Stiker'}</button>
                </div>
              </div>

              <div
                id="inspector-tabpanel"
                data-inspector-panel
                role="tabpanel"
                aria-labelledby="tab-${this.state.editorTab}"
              ></div>

              <div class="export-actions">
                <div class="export-format-row" role="group" aria-label="Format file ekspor">
                  <span class="export-format-label">Format Unduhan</span>
                  <div class="export-format-switch">
                    <button
                      type="button"
                      class="export-format-btn"
                      data-export-format="png"
                      aria-pressed="${this.state.exportFormat === 'png'}"
                    >PNG</button>
                    <button
                      type="button"
                      class="export-format-btn"
                      data-export-format="jpeg"
                      aria-pressed="${this.state.exportFormat === 'jpeg'}"
                    >JPG</button>
                  </div>
                </div>

                <button type="button" class="btn btn-primary" data-action="download-png">
                  Unduh Hasil ${fmtLabel} (${layout.canvasWidth === 1200 ? '4R' : 'Strip'} / 300 DPI)
                </button>
                ${
                  layout.isDoubleStrip
                    ? `<button type="button" class="btn btn-secondary" data-action="download-single-strip">
                        Unduh 1 Strip Tunggal (600 x 1800)
                      </button>`
                    : ''
                }
                <div class="export-secondary-row">
                  <button type="button" class="btn btn-secondary" data-action="share-or-copy">
                    ${canShare ? 'Bagikan / Simpan Foto' : 'Salin Gambar'}
                  </button>
                  <button type="button" class="btn btn-secondary" data-action="new-session">
                    Mulai Sesi Baru
                  </button>
                </div>
              </div>
            </aside>
          </main>
        </div>
        ${this.renderToastHtml()}
      </div>
    `;

    this.bindSharedNav();
    this.bindStep3ShellEvents();
    this.renderEditorTabPanel();
    this.scheduleCanvasRender();

    if (typeof document !== 'undefined' && document.fonts?.ready && document.fonts.status !== 'loaded') {
      void document.fonts.ready.then(() => {
        if (this.state.step === 'editor') {
          this.basePrintCache = null;
          this.peekCacheKey = '';
          this.scheduleCanvasRender();
        }
      });
    }
  }

  private switchEditorTab(tab: EditorTab, moveFocus = false): void {
    if (tab === this.state.editorTab) return;
    this.editorSwapSourceIndex = null;
    this.state = { ...this.state, editorTab: tab };
    this.root.querySelectorAll<HTMLButtonElement>('[data-editor-tab]').forEach((el) => {
      const isCurrent = el.dataset.editorTab === tab;
      el.setAttribute('aria-selected', String(isCurrent));
      el.tabIndex = isCurrent ? 0 : -1;
      if (moveFocus && isCurrent) {
        el.focus();
      }
    });
    this.renderEditorTabPanel();
  }

  private syncExportFormatUi(): void {
    const layout = getLayout(this.state.layoutId);
    const fmtLabel = this.state.exportFormat === 'jpeg' ? 'JPG' : 'PNG';
    this.root.querySelectorAll<HTMLButtonElement>('[data-export-format]').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.dataset.exportFormat === this.state.exportFormat));
    });
    const dlBtn = this.root.querySelector<HTMLButtonElement>('[data-action="download-png"]');
    if (dlBtn) {
      dlBtn.textContent = `Unduh Hasil ${fmtLabel} (${layout.canvasWidth === 1200 ? '4R' : 'Strip'} / 300 DPI)`;
    }
    const specPill = this.root.querySelector<HTMLElement>('[data-export-spec-pill]');
    if (specPill) {
      specPill.textContent = `${layout.sizeLabel} / ${fmtLabel} 300 DPI`;
    }
  }

  private renderEditorTabPanel(): void {
    const panel = this.root.querySelector<HTMLElement>('[data-inspector-panel]');
    if (!panel) return;
    const focusSel = this.captureFocusSelector();
    panel.setAttribute('aria-labelledby', `tab-${this.state.editorTab}`);

    const stickerCount = this.state.stickers.length;
    const stickerTabBtn = this.root.querySelector<HTMLButtonElement>('[data-editor-tab="sticker"]');
    if (stickerTabBtn) {
      stickerTabBtn.textContent = stickerCount > 0 ? `Stiker (${stickerCount})` : 'Stiker';
    }

    const previewCanvas = this.root.querySelector<HTMLCanvasElement>('[data-preview-canvas]');
    previewCanvas?.classList.toggle('preview-canvas--has-stickers', stickerCount > 0);
    const caption = this.root.querySelector<HTMLElement>('[data-preview-caption]');
    if (caption) {
      caption.textContent =
        stickerCount > 0
          ? 'Geser stiker di atas foto, atau usap kanan/kiri dengan jari atau trackpad untuk ganti bingkai.'
          : 'Usap kanan atau kiri pakai jari di HP maupun dua jari di trackpad laptop untuk mencoba 16 bingkai.';
    }

    if (this.state.editorTab === 'frame') {
      const layout = getLayout(this.state.layoutId);
      const activeTemplate = getTemplate(this.state.templateId);
      const todayStamp = formatDateStamp();
      const supportsCutGuide =
        layout.isDoubleStrip &&
        activeTemplate.style !== 'polka' &&
        activeTemplate.style !== 'checker';

      panel.innerHTML = `
        <div>
          <p class="inspector-section-label">
            <span>Tema &amp; Motif Bingkai</span>
            <span class="inspector-section-value">${escapeHtml(activeTemplate.name)}</span>
          </p>
          <div class="template-grid">
            ${TEMPLATES.map(
              (tpl) => `
                <button
                  type="button"
                  class="template-card"
                  data-template-id="${tpl.id}"
                  aria-pressed="${tpl.id === this.state.templateId}"
                >
                  <span
                    class="template-swatch"
                    style="--sw-a: ${tpl.swatchPrimary}; --sw-b: ${tpl.swatchSecondary};"
                    aria-hidden="true"
                  ></span>
                  <span class="template-card-text">
                    <span class="template-card-name">${escapeHtml(tpl.name)}</span>
                    <span class="template-card-sub">${escapeHtml(tpl.subtitle)}</span>
                  </span>
                </button>
              `,
            ).join('')}
          </div>
        </div>

        <div style="margin-top: 16px;">
          <p class="inspector-section-label">
            <span>Teks &amp; Tampilan Cetak</span>
          </p>
          <div class="ios-group">
            <label class="ios-row" for="bilik-title-input">
              <span class="ios-row-label">Judul Pita</span>
              <input
                id="bilik-title-input"
                type="text"
                class="ios-text-input"
                maxlength="28"
                value="${escapeHtml(this.state.title)}"
                placeholder="Bilik Foto"
                data-title-input
              />
            </label>
            <div class="ios-row">
              <span class="ios-row-label">Cap Tanggal (${todayStamp})</span>
              <button
                type="button"
                role="switch"
                class="ios-switch"
                data-action="toggle-date"
                aria-checked="${this.state.showDate}"
                aria-label="Tampilkan cap tanggal pada bingkai"
              >
                <span class="ios-switch-thumb"></span>
              </button>
            </div>
            ${
              supportsCutGuide
                ? `
                  <div class="ios-row">
                    <span class="ios-row-label">Garis Potong Tengah</span>
                    <button
                      type="button"
                      role="switch"
                      class="ios-switch"
                      data-action="toggle-cut-guide"
                      aria-checked="${this.state.showCutGuide}"
                      aria-label="Tampilkan garis putus-putus potong tengah 4R"
                    >
                      <span class="ios-switch-thumb"></span>
                    </button>
                  </div>
                `
                : ''
            }
          </div>
        </div>
      `;

      panel.querySelectorAll<HTMLButtonElement>('[data-template-id]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.templateId as TemplateId | undefined;
          if (!id || id === this.state.templateId) return;
          this.selectTemplateWithSync(id, null);
        });
      });

      panel.querySelector<HTMLInputElement>('[data-title-input]')?.addEventListener('input', (e) => {
        const val = (e.currentTarget as HTMLInputElement).value.slice(0, 28);
        this.state = { ...this.state, title: val };
        this.scheduleCanvasRender();
      });

      panel
        .querySelector<HTMLButtonElement>('[data-action="toggle-date"]')
        ?.addEventListener('click', () => {
          this.state = { ...this.state, showDate: !this.state.showDate };
          this.renderEditorTabPanel();
          this.scheduleCanvasRender();
        });

      panel
        .querySelector<HTMLButtonElement>('[data-action="toggle-cut-guide"]')
        ?.addEventListener('click', () => {
          this.state = { ...this.state, showCutGuide: !this.state.showCutGuide };
          this.renderEditorTabPanel();
          this.scheduleCanvasRender();
        });

      this.restoreFocusSelector(focusSel);
      return;
    }

    if (this.state.editorTab === 'crop') {
      const layout = getLayout(this.state.layoutId);
      const slotIdx = Math.min(this.selectedCropSlotIndex, Math.max(0, this.state.slots.length - 1));
      this.selectedCropSlotIndex = slotIdx;
      const photo = this.state.slots[slotIdx] ?? null;
      const layoutSlot = layout.slots.find((s) => s.sourceIndex === slotIdx) ?? layout.slots[0]!;
      const cropX = photo?.cropX ?? 0;
      const cropY = photo?.cropY ?? 0;
      const slack = photo
        ? getCoverCropSlack(
            photo.image.width,
            photo.image.height,
            layoutSlot.width,
            layoutSlot.height,
          )
        : { canPanX: false, canPanY: false };
      const isSwapping = this.editorSwapSourceIndex === slotIdx;

      panel.innerHTML = `
        <div class="crop-panel">
          <div>
            <p class="inspector-section-label">
              <span>${
                this.editorSwapSourceIndex !== null
                  ? `Pilih slot tujuan tukar (Slot ${this.editorSwapSourceIndex + 1})`
                  : 'Pilih Foto untuk Diatur'
              }</span>
              <span class="inspector-section-value">Slot ${slotIdx + 1} / ${this.state.slots.length}</span>
            </p>
            <div class="crop-slot-grid">
              ${this.state.slots
                .map((slot, idx) => {
                  const isSelected = idx === slotIdx;
                  const isSource = idx === this.editorSwapSourceIndex;
                  return `
                    <button
                      type="button"
                      class="crop-slot-btn ${isSource ? 'crop-slot-btn--swap' : ''}"
                      data-crop-slot="${idx}"
                      aria-pressed="${isSelected}"
                      aria-label="Pilih posisi foto Slot ${idx + 1}"
                    >
                      ${
                        slot
                          ? `<img class="crop-slot-img" src="${escapeHtml(slot.image.previewUrl)}" alt="Thumbnail slot ${idx + 1}" />`
                          : ''
                      }
                      <span class="crop-slot-num">${idx + 1}</span>
                    </button>
                  `;
                })
                .join('')}
            </div>
          </div>

          <div class="sticker-editor-box">
            ${
              slack.canPanX
                ? `
                  <label class="range-row">
                    <span>Kiri / Kanan</span>
                    <input
                      type="range"
                      min="-1"
                      max="1"
                      step="0.02"
                      value="${cropX}"
                      data-crop-pan-x
                      aria-label="Geser posisi crop horizontal Slot ${slotIdx + 1}"
                    />
                    <span class="range-val" data-crop-x-val>${Math.round(cropX * 100)}%</span>
                  </label>
                `
                : ''
            }
            ${
              slack.canPanY
                ? `
                  <label class="range-row">
                    <span>Atas / Bawah</span>
                    <input
                      type="range"
                      min="-1"
                      max="1"
                      step="0.02"
                      value="${cropY}"
                      data-crop-pan-y
                      aria-label="Geser posisi crop vertikal Slot ${slotIdx + 1}"
                    />
                    <span class="range-val" data-crop-y-val>${Math.round(cropY * 100)}%</span>
                  </label>
                `
                : ''
            }
            ${
              !slack.canPanX && !slack.canPanY
                ? `<p class="sticker-tip">Rasio foto pada Slot ${slotIdx + 1} sudah pas dengan ukuran bingkai, jadi tidak ada area yang terpotong.</p>`
                : ''
            }

            <div class="sticker-actions-row">
              <button
                type="button"
                class="btn btn-secondary"
                data-action="swap-editor-slot"
                aria-pressed="${isSwapping}"
              >${isSwapping ? 'Batal Tukar' : 'Tukar Urutan Slot'}</button>
              ${
                slack.canPanX || slack.canPanY
                  ? `<button type="button" class="btn btn-secondary" data-action="reset-slot-crop" ${
                      cropX === 0 && cropY === 0 ? 'disabled' : ''
                    }>Reset Posisi</button>`
                  : ''
              }
            </div>
          </div>
        </div>
      `;

      panel.querySelectorAll<HTMLButtonElement>('[data-crop-slot]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const idx = Number(btn.dataset.cropSlot);
          if (Number.isNaN(idx)) return;
          if (this.editorSwapSourceIndex !== null) {
            const source = this.editorSwapSourceIndex;
            this.editorSwapSourceIndex = null;
            if (source !== idx) {
              this.state = swapSlotPhotos(this.state, source, idx);
              this.selectedCropSlotIndex = idx;
              this.basePrintCache = null;
              this.peekCacheKey = '';
              this.showToast(`Slot ${source + 1} dan Slot ${idx + 1} ditukar.`);
              this.scheduleCanvasRender();
            }
            this.renderEditorTabPanel();
            return;
          }
          this.selectedCropSlotIndex = idx;
          this.renderEditorTabPanel();
        });
      });

      const bindPanSlider = (selector: string, axis: 'cropX' | 'cropY', valSelector: string) => {
        const slider = panel.querySelector<HTMLInputElement>(selector);
        if (!slider) return;
        slider.addEventListener('input', (e) => {
          const val = Number((e.currentTarget as HTMLInputElement).value);
          this.state = updateSlotCrop(this.state, slotIdx, { [axis]: val });
          const valEl = panel.querySelector<HTMLElement>(valSelector);
          if (valEl) valEl.textContent = `${Math.round(val * 100)}%`;
          const resetBtn = panel.querySelector<HTMLButtonElement>('[data-action="reset-slot-crop"]');
          const updated = this.state.slots[slotIdx];
          if (resetBtn && updated) {
            resetBtn.disabled = (updated.cropX ?? 0) === 0 && (updated.cropY ?? 0) === 0;
          }
          this.scheduleCanvasRender({ skipPeeks: true });
        });
        slider.addEventListener('change', () => {
          this.scheduleCanvasRender({ skipPeeks: false });
        });
      };

      bindPanSlider('[data-crop-pan-x]', 'cropX', '[data-crop-x-val]');
      bindPanSlider('[data-crop-pan-y]', 'cropY', '[data-crop-y-val]');

      panel
        .querySelector<HTMLButtonElement>('[data-action="swap-editor-slot"]')
        ?.addEventListener('click', () => {
          this.editorSwapSourceIndex = this.editorSwapSourceIndex === slotIdx ? null : slotIdx;
          this.renderEditorTabPanel();
        });

      panel
        .querySelector<HTMLButtonElement>('[data-action="reset-slot-crop"]')
        ?.addEventListener('click', () => {
          this.state = updateSlotCrop(this.state, slotIdx, { cropX: 0, cropY: 0 });
          this.renderEditorTabPanel();
          this.scheduleCanvasRender();
        });

      this.restoreFocusSelector(focusSel);
      return;
    }

    if (this.state.editorTab === 'filter') {
      const thumbs = this.ensureFilterThumbnails();
      const activeFilter = FILTERS.find((f) => f.id === this.state.filterId) ?? FILTERS[0]!;
      panel.innerHTML = `
        <div>
          <p class="inspector-section-label">
            <span>Filter Warna Foto</span>
            <span class="inspector-section-value">${escapeHtml(activeFilter.name)}</span>
          </p>
          <div class="filter-grid">
            ${FILTERS.map(
              (f) => `
                <button
                  type="button"
                  class="filter-card"
                  data-filter-id="${f.id}"
                  aria-pressed="${f.id === this.state.filterId}"
                >
                  <img class="filter-thumb" src="${escapeHtml(thumbs[f.id])}" alt="Pratinjau filter ${escapeHtml(f.name)}" />
                  <span class="filter-card-meta">
                    <span class="filter-card-name">${escapeHtml(f.shortName)}</span>
                    <span class="filter-card-desc">${escapeHtml(f.description)}</span>
                  </span>
                </button>
              `,
            ).join('')}
          </div>
        </div>
      `;

      panel.querySelectorAll<HTMLButtonElement>('[data-filter-id]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.filterId as FilterId | undefined;
          if (!id) return;
          this.state = { ...this.state, filterId: id };
          this.renderEditorTabPanel();
          this.scheduleCanvasRender();
        });
      });
      this.restoreFocusSelector(focusSel);
      return;
    }

    // Tab: Stiker (Emoji-focused)
    const layout = getLayout(this.state.layoutId);
    const selectedSticker =
      this.state.stickers.find((s) => s.id === this.state.selectedStickerId) ?? null;
    const categoryEmojis = getEmojiStickersByCategory(this.stickerCategory);

    panel.innerHTML = `
      <div style="display: flex; flex-direction: column; gap: 14px;">
        ${
          layout.duplicateHalf
            ? `
              <div class="ios-group">
                <div class="ios-row">
                  <span class="ios-row-label">Duplikat stiker ke 2 strip</span>
                  <button
                    type="button"
                    role="switch"
                    class="ios-switch"
                    data-action="toggle-twin-mirror"
                    aria-checked="${this.state.mirrorStickersOnTwin}"
                    aria-label="Duplikat stiker otomatis ke strip kembar"
                  >
                    <span class="ios-switch-thumb"></span>
                  </button>
                </div>
              </div>
            `
            : ''
        }

        <div>
          <p class="inspector-section-label">
            <span>Pilih Stiker Emoji</span>
            <span class="inspector-section-value">${this.state.stickers.length} terpasang</span>
          </p>

          <div class="emoji-cat-row" role="group" aria-label="Kategori stiker emoji">
            ${STICKER_CATEGORIES.map(
              (cat) => `
                <button
                  type="button"
                  class="emoji-cat-pill"
                  data-sticker-cat="${cat.id}"
                  aria-pressed="${cat.id === this.stickerCategory}"
                >${escapeHtml(cat.label)}</button>
              `,
            ).join('')}
          </div>

          <div class="sticker-palette-grid">
            ${categoryEmojis
              .map(
                (def) => `
                  <button
                    type="button"
                    class="sticker-btn"
                    data-add-emoji="${escapeHtml(def.emoji)}"
                    title="${escapeHtml(def.label)}"
                    aria-label="Tambah stiker ${escapeHtml(def.label)} ${escapeHtml(def.emoji)}"
                  >
                    <span class="sticker-emoji-glyph" aria-hidden="true">${def.emoji}</span>
                  </button>
                `,
              )
              .join('')}
          </div>
        </div>

        <div>
          <label class="inspector-section-label" for="bilik-custom-emoji">
            <span>Emoji Lain dari Keyboard</span>
          </label>
          <form class="custom-emoji-form" data-custom-sticker-form>
            <input
              id="bilik-custom-emoji"
              type="text"
              class="custom-emoji-input"
              maxlength="12"
              placeholder="Ketik atau tempel emoji..."
              data-custom-sticker-input
            />
            <button type="submit" class="btn btn-secondary">Tambah</button>
          </form>
        </div>

        ${
          selectedSticker
            ? `
              <div class="sticker-editor-box" data-selected-sticker-box>
                <div class="sticker-selected-head">
                  <span class="sticker-selected-badge">${escapeHtml(selectedSticker.text)}</span>
                  <span class="sticker-selected-label">Stiker terpilih</span>
                </div>
                <label class="range-row">
                  <span>Ukuran</span>
                  <input
                    type="range"
                    min="0.45"
                    max="2.2"
                    step="0.05"
                    value="${selectedSticker.scale}"
                    data-sticker-scale
                    aria-label="Ukuran stiker terpilih"
                  />
                  <span class="range-val" data-scale-val>${selectedSticker.scale.toFixed(1)}x</span>
                </label>
                <label class="range-row">
                  <span>Putar</span>
                  <input
                    type="range"
                    min="-180"
                    max="180"
                    step="1"
                    value="${selectedSticker.rotation}"
                    data-sticker-rotate
                    aria-label="Rotasi stiker terpilih"
                  />
                  <span class="range-val" data-rotate-val>${selectedSticker.rotation}&deg;</span>
                </label>
                <div class="sticker-actions-row">
                  <button type="button" class="btn btn-secondary" data-action="duplicate-sticker">Duplikat</button>
                  <button type="button" class="btn btn-secondary" data-action="delete-sticker">Hapus</button>
                </div>
                <p class="sticker-tip">Seret emoji langsung di atas foto, atau pakai panah keyboard untuk geser halus.</p>
              </div>
            `
            : `<p class="sticker-tip">Ketuk emoji favoritmu atau tempel langsung dari keyboard HP/laptop.</p>`
        }

        ${
          this.state.stickers.length > 0
            ? `<button type="button" class="btn btn-secondary" data-action="clear-stickers">Hapus Semua Stiker</button>`
            : ''
        }
      </div>
    `;

    panel
      .querySelector<HTMLButtonElement>('[data-action="toggle-twin-mirror"]')
      ?.addEventListener('click', () => {
        this.state = {
          ...this.state,
          mirrorStickersOnTwin: !this.state.mirrorStickersOnTwin,
        };
        this.renderEditorTabPanel();
        this.scheduleCanvasRender();
      });

    panel.querySelectorAll<HTMLButtonElement>('[data-sticker-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cat = btn.dataset.stickerCat as StickerCategoryId | undefined;
        if (!cat || cat === this.stickerCategory) return;
        this.stickerCategory = cat;
        this.renderEditorTabPanel();
      });
    });

    panel.querySelectorAll<HTMLButtonElement>('[data-add-emoji]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const emoji = btn.dataset.addEmoji;
        if (!emoji) return;
        this.state = addSticker(this.state, emoji);
        this.renderEditorTabPanel();
        this.scheduleCanvasRender();
      });
    });

    panel
      .querySelector<HTMLFormElement>('[data-custom-sticker-form]')
      ?.addEventListener('submit', (e) => {
        e.preventDefault();
        const input = panel.querySelector<HTMLInputElement>('[data-custom-sticker-input]');
        const value = (input?.value ?? '').trim();
        if (!value) {
          this.showToast('Ketik atau tempel emoji terlebih dahulu.');
          return;
        }
        this.state = addSticker(this.state, value);
        this.renderEditorTabPanel();
        this.scheduleCanvasRender();
      });

    const scaleInput = panel.querySelector<HTMLInputElement>('[data-sticker-scale]');
    scaleInput?.addEventListener('input', (e) => {
      if (!this.state.selectedStickerId) return;
      const scale = Number((e.currentTarget as HTMLInputElement).value);
      this.state = updateSticker(this.state, this.state.selectedStickerId, { scale });
      const valEl = panel.querySelector<HTMLElement>('[data-scale-val]');
      if (valEl) valEl.textContent = `${scale.toFixed(1)}x`;
      this.scheduleCanvasRender({ skipPeeks: true });
    });
    scaleInput?.addEventListener('change', () => this.scheduleCanvasRender({ skipPeeks: false }));

    const rotateInput = panel.querySelector<HTMLInputElement>('[data-sticker-rotate]');
    rotateInput?.addEventListener('input', (e) => {
      if (!this.state.selectedStickerId) return;
      const rotation = Number((e.currentTarget as HTMLInputElement).value);
      this.state = updateSticker(this.state, this.state.selectedStickerId, { rotation });
      const valEl = panel.querySelector<HTMLElement>('[data-rotate-val]');
      if (valEl) valEl.textContent = `${rotation}°`;
      this.scheduleCanvasRender({ skipPeeks: true });
    });
    rotateInput?.addEventListener('change', () => this.scheduleCanvasRender({ skipPeeks: false }));

    panel
      .querySelector<HTMLButtonElement>('[data-action="duplicate-sticker"]')
      ?.addEventListener('click', () => {
        if (!this.state.selectedStickerId) return;
        this.state = duplicateSticker(this.state, this.state.selectedStickerId);
        this.renderEditorTabPanel();
        this.scheduleCanvasRender();
      });

    panel
      .querySelector<HTMLButtonElement>('[data-action="delete-sticker"]')
      ?.addEventListener('click', () => {
        if (!this.state.selectedStickerId) return;
        this.state = removeSticker(this.state, this.state.selectedStickerId);
        this.renderEditorTabPanel();
        this.scheduleCanvasRender();
      });

    panel
      .querySelector<HTMLButtonElement>('[data-action="clear-stickers"]')
      ?.addEventListener('click', () => {
        this.state = clearStickers(this.state);
        this.renderEditorTabPanel();
        this.scheduleCanvasRender();
      });

    this.restoreFocusSelector(focusSel);
  }

  private syncCarouselMeta(): void {
    const activeTpl = getTemplate(this.state.templateId);
    const adj = getAdjacentTemplateIds(this.state.templateId);

    const titleEl = this.root.querySelector<HTMLElement>('[data-carousel-title]');
    if (titleEl) titleEl.textContent = activeTpl.name;
    const subEl = this.root.querySelector<HTMLElement>('[data-carousel-sub]');
    if (subEl) subEl.textContent = activeTpl.subtitle;
    const countEl = this.root.querySelector<HTMLElement>('[data-carousel-counter]');
    if (countEl) countEl.textContent = `${adj.index + 1} / ${adj.total}`;

    const previewCanvas = this.root.querySelector<HTMLCanvasElement>('[data-preview-canvas]');
    if (previewCanvas) {
      previewCanvas.setAttribute(
        'aria-label',
        `Pratinjau hasil cetak photobooth dengan bingkai ${activeTpl.name}`,
      );
    }

    if (this.state.editorTab === 'frame') {
      this.renderEditorTabPanel();
      const activeBtn = this.root.querySelector<HTMLButtonElement>(
        `[data-template-id="${this.state.templateId}"]`,
      );
      if (activeBtn && typeof activeBtn.scrollIntoView === 'function') {
        activeBtn.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      }
    }
  }

  private selectTemplateWithSync(id: TemplateId, slideDir: 'left' | 'right' | null): void {
    this.state = { ...this.state, templateId: id };
    this.syncCarouselMeta();
    this.scheduleCanvasRender();

    const activeSlot = this.root.querySelector<HTMLElement>('[data-carousel-active]');
    if (activeSlot && slideDir) {
      activeSlot.classList.remove('carousel-enter-left', 'carousel-enter-right');
      void activeSlot.offsetWidth;
      activeSlot.classList.add(slideDir === 'right' ? 'carousel-enter-right' : 'carousel-enter-left');
    }
  }

  private stepTemplate(delta: -1 | 1): void {
    const adj = getAdjacentTemplateIds(this.state.templateId);
    const nextId = delta > 0 ? adj.next : adj.prev;
    this.selectTemplateWithSync(nextId, delta > 0 ? 'right' : 'left');
  }

  private bindStep3ShellEvents(): void {
    this.root
      .querySelector<HTMLButtonElement>('[data-action="back-capture"]')
      ?.addEventListener('click', () => this.goToStep('capture'));

    this.root.querySelectorAll<HTMLElement>('[data-carousel-peek]').forEach((el) => {
      const dir: -1 | 1 = el.dataset.carouselPeek === 'prev' ? -1 : 1;
      el.addEventListener('click', () => {
        if (this.gestures.isPeekClickSuppressed()) return;
        this.stepTemplate(dir);
      });
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          this.stepTemplate(dir);
        }
      });
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-editor-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tab = btn.dataset.editorTab as EditorTab | undefined;
        if (tab) this.switchEditorTab(tab, false);
      });
      btn.addEventListener('keydown', (e) => {
        const idx = EDITOR_TAB_ORDER.indexOf(this.state.editorTab);
        if (idx === -1) return;
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          this.switchEditorTab(EDITOR_TAB_ORDER[(idx + 1) % EDITOR_TAB_ORDER.length]!, true);
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          this.switchEditorTab(
            EDITOR_TAB_ORDER[(idx - 1 + EDITOR_TAB_ORDER.length) % EDITOR_TAB_ORDER.length]!,
            true,
          );
        } else if (e.key === 'Home') {
          e.preventDefault();
          this.switchEditorTab(EDITOR_TAB_ORDER[0]!, true);
        } else if (e.key === 'End') {
          e.preventDefault();
          this.switchEditorTab(EDITOR_TAB_ORDER[EDITOR_TAB_ORDER.length - 1]!, true);
        }
      });
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-export-format]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const fmt = btn.dataset.exportFormat as ExportFormat | undefined;
        if (!fmt || fmt === this.state.exportFormat) return;
        this.state = { ...this.state, exportFormat: fmt };
        this.syncExportFormatUi();
      });
    });

    this.root
      .querySelector<HTMLButtonElement>('[data-action="download-png"]')
      ?.addEventListener('click', () => void this.handleExportImage('download'));

    this.root
      .querySelector<HTMLButtonElement>('[data-action="download-single-strip"]')
      ?.addEventListener('click', () => void this.handleExportImage('single-strip'));

    this.root
      .querySelector<HTMLButtonElement>('[data-action="share-or-copy"]')
      ?.addEventListener('click', () => void this.handleExportImage('share'));

    this.root
      .querySelector<HTMLButtonElement>('[data-action="new-session"]')
      ?.addEventListener('click', () => this.handleResetSession());

    const carousel = this.root.querySelector<HTMLElement>('[data-frame-carousel]');
    const canvas = this.root.querySelector<HTMLCanvasElement>('[data-preview-canvas]');
    if (carousel && canvas) {
      this.gestures.bind(carousel, canvas, {
        getState: () => this.state,
        setState: (next) => {
          this.state = next;
        },
        stepTemplate: (delta) => this.stepTemplate(delta),
        renderEditorTabPanel: () => this.renderEditorTabPanel(),
        scheduleCanvasRender: (opts) => this.scheduleCanvasRender(opts),
      });
    }
  }

  private getBasePrintCanvas(dateText: string | null, showCutGuide = this.state.showCutGuide): HTMLCanvasElement {
    const slotKey = this.state.slots
      .map((s) => (s ? `${s.id}:${(s.cropX ?? 0).toFixed(2)},${(s.cropY ?? 0).toFixed(2)}` : ''))
      .join('|');
    const key = `${this.state.layoutId}|${this.state.templateId}|${this.state.filterId}|${slotKey}|${this.state.title}|${dateText ?? ''}|${showCutGuide ? 1 : 0}`;
    if (this.basePrintCache && this.basePrintCache.key === key) {
      return this.basePrintCache.canvas;
    }

    const baseCanvas = this.basePrintCache?.canvas ?? document.createElement('canvas');
    renderBaseStripToCanvas(baseCanvas, {
      layoutId: this.state.layoutId,
      templateId: this.state.templateId,
      filterId: this.state.filterId,
      slots: this.state.slots,
      title: this.state.title,
      dateText,
      showCutGuide,
      filteredSlotCache: this.filteredSlotCache,
    });
    this.basePrintCache = { key, canvas: baseCanvas };
    return baseCanvas;
  }

  private scheduleCanvasRender(options?: { readonly skipPeeks?: boolean }): void {
    if (!options?.skipPeeks) {
      this.pendingNeedsPeekRender = true;
    }
    if (this.rafRenderId !== null) return;

    const renderNow = () => {
      this.rafRenderId = null;
      const shouldRenderPeeks = this.pendingNeedsPeekRender;
      this.pendingNeedsPeekRender = false;

      const canvas = this.root.querySelector<HTMLCanvasElement>('[data-preview-canvas]');
      if (!canvas || this.state.step !== 'editor') return;
      const dateText = this.state.showDate ? formatDateStamp() : null;
      const baseCanvas = this.getBasePrintCanvas(dateText);
      const sharedOpts = {
        layoutId: this.state.layoutId,
        filterId: this.state.filterId,
        slots: this.state.slots,
        title: this.state.title,
        dateText,
        showCutGuide: this.state.showCutGuide,
        stickers: this.state.stickers,
        mirrorStickersOnTwin: this.state.mirrorStickersOnTwin,
        filteredSlotCache: this.filteredSlotCache,
      };

      renderStripToCanvas(
        canvas,
        {
          ...sharedOpts,
          templateId: this.state.templateId,
          selectedStickerId: this.state.selectedStickerId,
          includeSelection: true,
        },
        baseCanvas,
      );

      if (!shouldRenderPeeks) return;

      const stickerSig = this.state.stickers
        .map((s) => `${s.id}:${s.nx.toFixed(2)},${s.ny.toFixed(2)},${s.scale.toFixed(2)},${s.rotation}`)
        .join(';');
      const nextPeekKey = `${this.basePrintCache?.key ?? ''}|${this.state.mirrorStickersOnTwin ? 1 : 0}|${stickerSig}`;
      if (nextPeekKey === this.peekCacheKey) return;
      this.peekCacheKey = nextPeekKey;

      const adj = getAdjacentTemplateIds(this.state.templateId);
      const prevCanvas = this.root.querySelector<HTMLCanvasElement>('[data-carousel-prev]');
      if (prevCanvas) {
        renderScaledStripToCanvas(
          prevCanvas,
          { ...sharedOpts, templateId: adj.prev, selectedStickerId: null, includeSelection: false },
          0.42,
        );
      }
      const nextCanvas = this.root.querySelector<HTMLCanvasElement>('[data-carousel-next]');
      if (nextCanvas) {
        renderScaledStripToCanvas(
          nextCanvas,
          { ...sharedOpts, templateId: adj.next, selectedStickerId: null, includeSelection: false },
          0.42,
        );
      }
    };

    if (typeof requestAnimationFrame === 'function') {
      this.rafRenderId = requestAnimationFrame(renderNow);
    } else {
      renderNow();
    }
  }

  private setExportButtonsBusy(busy: boolean): void {
    for (const sel of [
      '[data-action="download-png"]',
      '[data-action="download-single-strip"]',
      '[data-action="share-or-copy"]',
    ]) {
      const btn = this.root.querySelector<HTMLButtonElement>(sel);
      if (btn) {
        btn.disabled = busy;
        btn.setAttribute('aria-busy', String(busy));
      }
    }
  }

  private async handleExportImage(action: 'download' | 'share' | 'single-strip'): Promise<void> {
    if (this.isExporting) return;
    this.isExporting = true;
    this.setExportButtonsBusy(true);

    try {
      const layout = getLayout(this.state.layoutId);
      const format = this.state.exportFormat;
      const mimeType: 'image/png' | 'image/jpeg' = format === 'jpeg' ? 'image/jpeg' : 'image/png';
      const fmtLabel = format === 'jpeg' ? 'JPG' : 'PNG';
      const dateText = this.state.showDate ? formatDateStamp() : null;
      const suffix = action === 'single-strip' ? 'strip' : '';
      const filename = buildExportFilename(this.state.layoutId, new Date(), format, suffix);

      const renderExportCanvas = (forceNoCutGuide: boolean): HTMLCanvasElement => {
        const showCutGuide = forceNoCutGuide ? false : this.state.showCutGuide;
        const baseCanvas = this.getBasePrintCanvas(dateText, showCutGuide);
        const exportCanvas = document.createElement('canvas');
        renderStripToCanvas(
          exportCanvas,
          {
            layoutId: this.state.layoutId,
            templateId: this.state.templateId,
            filterId: this.state.filterId,
            slots: this.state.slots,
            title: this.state.title,
            dateText,
            showCutGuide,
            stickers: this.state.stickers,
            selectedStickerId: null,
            mirrorStickersOnTwin: this.state.mirrorStickersOnTwin,
            includeSelection: false,
          },
          baseCanvas,
        );
        return action === 'single-strip'
          ? renderSingleStripSlice(exportCanvas, layout)
          : exportCanvas;
      };

      const buildBlob = async (targetFormat: ExportFormat = format): Promise<Blob> => {
        const canvas = renderExportCanvas(action === 'single-strip');
        return targetFormat === 'png'
          ? canvasToPngBlob(canvas)
          : canvasToImageBlob(canvas, 'jpeg');
      };

      if (action === 'download' || action === 'single-strip') {
        const blob = await buildBlob(format);
        downloadBlob(blob, filename);
        this.showToast(
          action === 'single-strip'
            ? `1 Strip ${fmtLabel} (600 x 1800) tersimpan (${filename}).`
            : `${fmtLabel} 300 DPI tersimpan (${filename}).`,
        );
        return;
      }

      const blobPromise = buildBlob(format);
      const outcome = await shareOrCopyImage(
        blobPromise,
        filename,
        mimeType,
        format === 'jpeg' ? () => buildBlob('png') : undefined,
      );
      if (outcome === 'shared') {
        this.showToast('Berhasil dibagikan. Pilih Save Image untuk menyimpan ke Galeri.');
      } else if (outcome === 'copied') {
        this.showToast('Hasil foto berhasil disalin ke clipboard.');
      } else if (outcome === 'cancelled') {
        this.showToast('Berbagi dibatalkan.');
      } else {
        const blob = await blobPromise;
        downloadBlob(blob, filename);
        this.showToast(`Browser tidak mendukung salin/bagi langsung; ${fmtLabel} langsung diunduh.`);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal mengekspor gambar.';
      this.showToast(msg);
    } finally {
      this.isExporting = false;
      this.setExportButtonsBusy(false);
    }
  }

  private bindSharedNav(): void {
    this.root.querySelectorAll<HTMLButtonElement>('[data-nav-step]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.navStep as StepId | undefined;
        if (!target || target === this.state.step) return;
        this.goToStep(target);
      });
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-action="go-landing"]').forEach((btn) => {
      btn.addEventListener('click', () => this.goToStep('landing'));
    });
  }

  private handleKeyDown(e: KeyboardEvent): void {
    const activeEl = document.activeElement;
    const activeTag = (activeEl?.tagName ?? '').toLowerCase();
    const isTyping = activeTag === 'input' || activeTag === 'textarea';
    const isTabControl = activeEl?.getAttribute('role') === 'tab';

    if (e.key === 'Escape') {
      if (this.state.step === 'capture' && this.isSessionRunning) {
        this.cancelRunningSession();
        this.showToast('Sesi foto otomatis dibatalkan.');
      } else if (this.state.step === 'capture' && this.swapSourceSlotIndex !== null) {
        this.swapSourceSlotIndex = null;
        this.renderSlotTray();
      } else if (this.state.step === 'editor' && this.editorSwapSourceIndex !== null) {
        this.editorSwapSourceIndex = null;
        if (this.state.editorTab === 'crop') this.renderEditorTabPanel();
      } else if (this.state.step === 'editor' && this.state.selectedStickerId) {
        this.state = { ...this.state, selectedStickerId: null };
        if (this.state.editorTab === 'sticker') this.renderEditorTabPanel();
        this.scheduleCanvasRender({ skipPeeks: true });
      }
      return;
    }

    if (isTyping || isTabControl || this.state.step !== 'editor') {
      return;
    }

    if (!this.state.selectedStickerId) {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        this.stepTemplate(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        this.stepTemplate(1);
      }
      return;
    }

    const selected = this.state.stickers.find((s) => s.id === this.state.selectedStickerId);
    if (!selected) return;

    const delta = e.shiftKey ? 0.04 : 0.012;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      this.state = updateSticker(this.state, selected.id, { nx: selected.nx - delta });
      this.scheduleCanvasRender({ skipPeeks: true });
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      this.state = updateSticker(this.state, selected.id, { nx: selected.nx + delta });
      this.scheduleCanvasRender({ skipPeeks: true });
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      this.state = updateSticker(this.state, selected.id, { ny: selected.ny - delta });
      this.scheduleCanvasRender({ skipPeeks: true });
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      this.state = updateSticker(this.state, selected.id, { ny: selected.ny + delta });
      this.scheduleCanvasRender({ skipPeeks: true });
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      this.state = removeSticker(this.state, selected.id);
      if (this.state.editorTab === 'sticker') this.renderEditorTabPanel();
      this.scheduleCanvasRender();
    }
  }
}
