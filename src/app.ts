import { CameraController, CameraError } from './camera';
import {
  buildExportFilename,
  canUseWebShareFiles,
  canvasToPngBlob,
  downloadBlob,
  shareOrCopyPng,
} from './exporter';
import { FILTERS } from './filters';
import { getLayout, LAYOUTS } from './layouts';
import { decodeImageFile, disposePhotoSlot, disposePhotoSlots, validateImageFile } from './media';
import {
  createDemoSampleStrip,
  renderBaseStripToCanvas,
  renderFilterThumbnail,
  renderScaledStripToCanvas,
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
  updateSticker,
} from './state';
import {
  createStickerIconCanvas,
  hitTestStickerInstance,
  STICKER_CATALOG,
  STICKER_COLORS,
} from './stickers';
import { getAdjacentTemplateIds, getTemplate, TEMPLATES } from './templates';
import type {
  AppState,
  CameraTimerSeconds,
  CaptureMode,
  DecodedImage,
  EditorTab,
  FilterId,
  LayoutId,
  PhotoSlot,
  StepId,
  StickerKind,
  TemplateId,
} from './types';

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
  'double-4-twin': 'marun-polka',
  'single-4': 'film-35mm',
  'single-3': 'garis-studio',
  'grid-2x2': 'kartu-pos',
  'grid-2x3': 'coquette-lace',
};

function formatDateStamp(now = new Date()): string {
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yy = String(now.getFullYear()).slice(-2);
  return `${dd}.${mm}.${yy}`;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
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
  };
}

export class BilikApp {
  private readonly root: HTMLElement;
  private readonly camera: CameraController;
  private readonly decodeFile: (file: File) => Promise<DecodedImage>;

  private state: AppState = createInitialState();
  private cameraUi: CameraUiState = { status: 'idle' };
  private uploadFeedback: { text: string; isError: boolean } | null = null;
  private toastText = '';
  private toastTimer: number | null = null;

  private isSessionRunning = false;
  private sessionRunId = 0;
  private cameraReqId = 0;
  private activeCountdown: number | null = null;
  private freezePreviewUrl: string | null = null;
  private isCapturingSingle = false;
  private isExporting = false;

  private rafRenderId: number | null = null;
  private revealObserver: IntersectionObserver | null = null;
  private landingCleanup: (() => void) | null = null;
  private landingTemplateId: TemplateId = 'box-polka';
  private landingLayoutId: LayoutId = 'double-8';
  private demoCache = new Map<string, HTMLCanvasElement>();
  private filterThumbCache: { photoId: string; thumbs: Record<FilterId, string> } | null = null;
  private filteredSlotCache = new Map<string, HTMLCanvasElement>();
  private basePrintCache: { key: string; canvas: HTMLCanvasElement } | null = null;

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

  private clearCarouselGestureState(): void {
    this.dragState = null;
    this.swipeState = null;
    this.touchSwipeState = null;
    this.suppressPeekClickUntil = 0;
    if (this.wheelResetTimer !== null) {
      window.clearTimeout(this.wheelResetTimer);
      this.wheelResetTimer = null;
    }
  }

  destroy(): void {
    this.cancelRunningSession();
    this.stopCamera();
    this.disconnectRevealObserver();
    this.clearCarouselGestureState();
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
    window.removeEventListener('keydown', this.onKeyDownBound);
    document.removeEventListener('visibilitychange', this.onVisibilityChangeBound);
    window.removeEventListener('pagehide', this.onPageHideBound);
    document.body.classList.remove('theme-camera');
    this.root.innerHTML = '';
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

  private getDemoCanvas(layoutId: LayoutId, templateId: TemplateId, scale: number): HTMLCanvasElement {
    const key = `${layoutId}:${templateId}:${scale}`;
    let cached = this.demoCache.get(key);
    if (!cached) {
      cached = createDemoSampleStrip(layoutId, templateId, scale);
      this.demoCache.set(key, cached);
    }
    return cached;
  }

  private goToStep(step: StepId, captureMode?: CaptureMode): void {
    if (step === 'editor' && !isReadyForEditor(this.state)) {
      this.showToast('Lengkapi semua slot foto terlebih dahulu sebelum ke Bingkai.');
      return;
    }

    if (this.state.step === 'capture' && step !== 'capture') {
      this.cancelRunningSession();
      this.stopCamera();
    }

    if (this.state.step === 'editor' && step !== 'editor') {
      this.clearCarouselGestureState();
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
      'data-template-id',
      'data-filter-id',
      'data-add-sticker',
      'data-sticker-color',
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
    const { state: next, removedSlots } = selectLayout(this.state, layoutId);
    disposePhotoSlots(removedSlots);
    this.basePrintCache = null;
    this.state = next;
    this.renderCurrentStep();
    this.restoreFocusSelector(focusSel);
  }

  private handleResetSession(): void {
    this.cancelRunningSession();
    this.stopCamera();
    const { state: cleared, removedSlots } = clearAllSlots(this.state);
    disposePhotoSlots(removedSlots);
    this.filterThumbCache = null;
    this.filteredSlotCache.clear();
    this.basePrintCache = null;
    this.uploadFeedback = null;
    this.state = {
      ...clearStickers(cleared),
      step: 'layout',
      editorTab: 'frame',
    };
    this.renderCurrentStep();
    this.showToast('Sesi baru dimulai. Semua foto sebelumnya sudah dihapus.');
  }

  private disconnectRevealObserver(): void {
    if (this.revealObserver) {
      this.revealObserver.disconnect();
      this.revealObserver = null;
    }
    if (this.landingCleanup) {
      this.landingCleanup();
      this.landingCleanup = null;
    }
  }

  private renderCurrentStep(): void {
    this.disconnectRevealObserver();
    const isCamera = this.state.step === 'capture';
    this.setThemeMeta(isCamera);

    if (this.state.step === 'landing') {
      this.renderLanding();
    } else if (this.state.step === 'layout') {
      this.renderStep1();
    } else if (this.state.step === 'capture') {
      this.renderStep2();
    } else {
      this.renderStep3();
    }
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

  // ==================== LANDING PAGE (EDITORIAL ATELIER) ====================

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

  private openStudioWithPreset(layoutId: LayoutId, templateId: TemplateId): void {
    const { state: nextLayout, removedSlots } = selectLayout(this.state, layoutId);
    disposePhotoSlots(removedSlots);
    this.state = {
      ...nextLayout,
      templateId,
    };
    this.basePrintCache = null;
    this.goToStep('layout');
  }

  private updateLandingTemplatePreview(): void {
    const tpl = getTemplate(this.landingTemplateId);
    const layout = getLayout(this.landingLayoutId);
    const tplIndex = TEMPLATES.findIndex((t) => t.id === tpl.id) + 1;

    const stage = this.root.querySelector<HTMLElement>('[data-landing-preview-stage]');
    if (stage) {
      stage.innerHTML = '';
      const canvas = this.cloneDemoCanvas(
        this.landingLayoutId,
        this.landingTemplateId,
        0.34,
        'atelier-showcase-canvas',
      );
      stage.appendChild(canvas);
    }

    const codeEl = this.root.querySelector<HTMLElement>('[data-landing-tpl-code]');
    if (codeEl) {
      codeEl.textContent = `NO. ${String(tplIndex).padStart(2, '0')} / ${tpl.name.toUpperCase()} / ${layout.canvasWidth} x ${layout.canvasHeight} PX`;
    }
    const nameEl = this.root.querySelector<HTMLElement>('[data-landing-tpl-name]');
    if (nameEl) nameEl.textContent = tpl.name;
    const subEl = this.root.querySelector<HTMLElement>('[data-landing-tpl-sub]');
    if (subEl) subEl.textContent = `${tpl.subtitle} / ${layout.shortLabel}`;

    this.root.querySelectorAll<HTMLButtonElement>('[data-landing-template]').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.dataset.landingTemplate === this.landingTemplateId));
    });
    this.root.querySelectorAll<HTMLButtonElement>('[data-landing-layout]').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.dataset.landingLayout === this.landingLayoutId));
    });
  }

  private setupLandingRevealMotion(): void {
    const targets = Array.from(this.root.querySelectorAll<HTMLElement>('[data-reveal]'));
    const prefersReduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced || typeof IntersectionObserver === 'undefined') {
      targets.forEach((el) => el.classList.add('is-visible'));
      return;
    }

    this.revealObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            this.revealObserver?.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -28px 0px' },
    );

    targets.forEach((el) => this.revealObserver?.observe(el));

    // Gentle scroll-linked vertical float on the panoramic darkroom vitrine (desktop only).
    const spreadStage = this.root.querySelector<HTMLElement>('[data-landing-spread]');
    const finePointer =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(pointer: fine)').matches;

    if (spreadStage && finePointer) {
      let scrollRaf: number | null = null;
      const onScroll = () => {
        if (scrollRaf !== null) return;
        scrollRaf = requestAnimationFrame(() => {
          scrollRaf = null;
          const rect = spreadStage.getBoundingClientRect();
          const vh = window.innerHeight || 900;
          const progress = Math.max(-1, Math.min(1, (rect.top + rect.height * 0.5 - vh * 0.5) / vh));
          spreadStage.style.setProperty('--spread-drift', `${(progress * -18).toFixed(2)}px`);
        });
      };
      window.addEventListener('scroll', onScroll, { passive: true });
      onScroll();
      this.landingCleanup = () => {
        window.removeEventListener('scroll', onScroll);
        if (scrollRaf !== null) cancelAnimationFrame(scrollRaf);
      };
    }
  }

  private renderLanding(): void {
    const activeTpl = getTemplate(this.landingTemplateId);
    const activeLayout = getLayout(this.landingLayoutId);

    const spreadPresets: ReadonlyArray<{
      readonly layoutId: LayoutId;
      readonly templateId: TemplateId;
      readonly slotClass: string;
      readonly label: string;
      readonly tag: string;
    }> = [
      {
        layoutId: 'single-4',
        templateId: 'film-35mm',
        slotClass: 'vitrine-print--far-left',
        label: 'Roll Film 35mm',
        tag: 'Single 4-Cut',
      },
      {
        layoutId: 'double-4-twin',
        templateId: 'marun-polka',
        slotClass: 'vitrine-print--mid-left',
        label: 'Marun Polka',
        tag: '4 Kembar',
      },
      {
        layoutId: 'double-8',
        templateId: 'box-polka',
        slotClass: 'vitrine-print--center',
        label: 'Box Polka',
        tag: 'Double 4R',
      },
      {
        layoutId: 'grid-2x2',
        templateId: 'kartu-pos',
        slotClass: 'vitrine-print--mid-right',
        label: 'Kartu Pos',
        tag: 'Grid 2x2',
      },
      {
        layoutId: 'single-3',
        templateId: 'zine-editorial',
        slotClass: 'vitrine-print--far-right',
        label: 'Zine Editorial',
        tag: 'Single 3-Cut',
      },
    ];

    const atelierLayouts: ReadonlyArray<{ readonly id: LayoutId; readonly label: string }> = [
      { id: 'double-8', label: 'Double 4R' },
      { id: 'single-4', label: 'Single 4-Cut' },
      { id: 'grid-2x2', label: 'Kartu 2x2' },
    ];

    this.root.innerHTML = `
      <div class="bilik-shell bilik-shell--editorial bilik-view-enter">
        <div class="editorial-frame">
          <header class="editorial-header">
            <div class="editorial-brand-group">
              <span class="brand-wordmark editorial-wordmark">Bilik</span>
              <span class="editorial-edition">4R / 300 DPI</span>
            </div>

            <nav class="editorial-nav" aria-label="Navigasi beranda">
              <a class="editorial-nav-link" href="#koleksi">Koleksi</a>
              <a class="editorial-nav-link" href="#atelier">Bingkai</a>
            </nav>

            <div class="editorial-header-right">
              <button type="button" class="editorial-enter-btn" data-action="start-studio">
                <span class="editorial-shutter-dot" aria-hidden="true"></span>
                Masuk Bilik
              </button>
            </div>
          </header>

          <main class="editorial-main">
            <section class="kinetic-hero" data-landing-hero aria-label="Bilik, Photobooth 4R di Browser">
              <span class="crop-mark crop-mark--tl" aria-hidden="true"></span>
              <span class="crop-mark crop-mark--tr" aria-hidden="true"></span>
              <span class="crop-mark crop-mark--bl" aria-hidden="true"></span>
              <span class="crop-mark crop-mark--br" aria-hidden="true"></span>

              <div class="kinetic-stage" data-kinetic-bilik>
                <span class="kinetic-echo kinetic-echo--a" aria-hidden="true">Bilik</span>
                <span class="kinetic-echo kinetic-echo--b" aria-hidden="true">Bilik</span>
                <h1 class="kinetic-wordmark" aria-label="Bilik, Photobooth 4R di Browser">Bilik</h1>
                <span class="kinetic-shutter-rule" aria-hidden="true"></span>
              </div>

              <div class="kinetic-actions landing-fade-up" style="--delay: 180ms;">
                <button type="button" class="btn btn-editorial-dark btn-lg" data-action="start-studio">
                  <span class="editorial-shutter-dot" aria-hidden="true"></span>
                  Mulai Foto
                </button>
                <button type="button" class="btn btn-editorial-outline btn-lg" data-action="start-upload">
                  Unggah
                </button>
              </div>

              <a class="kinetic-scroll-cue" href="#koleksi" aria-label="Lihat koleksi bingkai Bilik">
                <span>Koleksi</span>
                <span class="kinetic-scroll-arrow" aria-hidden="true">&#8595;</span>
              </a>
            </section>

            <section id="koleksi" class="editorial-vitrine reveal-item" data-reveal data-landing-spread aria-label="Koleksi cetak Bilik">
              <div class="vitrine-meta-bar" aria-hidden="true">
                <span>ARCHIVE 01 / 05</span>
                <span>10 x 15 CM / 300 DPI</span>
              </div>

              <div class="vitrine-spread">
                ${spreadPresets
                  .map(
                    (preset, idx) => `
                      <button
                        type="button"
                        class="vitrine-print ${preset.slotClass}"
                        data-landing-spread-item="${preset.templateId}"
                        data-spread-layout="${preset.layoutId}"
                        style="--spread-delay: ${90 + idx * 55}ms;"
                        aria-label="Coba bingkai ${escapeHtml(preset.label)} (${escapeHtml(preset.tag)})"
                      >
                        <span class="vitrine-canvas-host" data-spread-host="${idx}" aria-hidden="true"></span>
                        <span class="vitrine-print-caption">
                          <strong>${escapeHtml(preset.label)}</strong>
                          <span>${escapeHtml(preset.tag)}</span>
                        </span>
                      </button>
                    `,
                  )
                  .join('')}
              </div>
            </section>

            <section id="atelier" class="editorial-atelier" aria-labelledby="heading-atelier">
              <div class="atelier-head reveal-item" data-reveal>
                <h2 id="heading-atelier" class="editorial-h2">
                  Bingkai <em>&amp;</em> Format.
                </h2>

                <div class="atelier-layout-switch" role="group" aria-label="Pilih format pratinjau bingkai">
                  ${atelierLayouts
                    .map(
                      (item) => `
                        <button
                          type="button"
                          class="atelier-layout-btn"
                          data-landing-layout="${item.id}"
                          aria-pressed="${item.id === this.landingLayoutId}"
                        >${escapeHtml(item.label)}</button>
                      `,
                    )
                    .join('')}
                </div>
              </div>

              <div class="atelier-grid reveal-item" data-reveal>
                <div class="atelier-pedestal">
                  <span class="atelier-code" data-landing-tpl-code>
                    NO. 01 / ${escapeHtml(activeTpl.name.toUpperCase())} / ${activeLayout.canvasWidth} x ${activeLayout.canvasHeight} PX
                  </span>
                  <div class="atelier-stage" data-landing-preview-stage aria-hidden="true"></div>
                  <div class="atelier-pedestal-footer">
                    <div>
                      <p class="atelier-tpl-name" data-landing-tpl-name>${escapeHtml(activeTpl.name)}</p>
                      <p class="atelier-tpl-sub" data-landing-tpl-sub>${escapeHtml(activeTpl.subtitle)} / ${escapeHtml(activeLayout.shortLabel)}</p>
                    </div>
                    <button type="button" class="btn btn-primary" data-action="use-landing-template">
                      Pakai Bingkai Ini
                    </button>
                  </div>
                </div>

                <div class="atelier-ledger" role="group" aria-label="Daftar enam belas bingkai Bilik">
                  ${TEMPLATES.map(
                    (tpl, i) => `
                      <button
                        type="button"
                        class="atelier-row"
                        data-landing-template="${tpl.id}"
                        aria-pressed="${tpl.id === this.landingTemplateId}"
                      >
                        <span class="atelier-row-num">${String(i + 1).padStart(2, '0')}</span>
                        <span
                          class="atelier-swatch"
                          style="--sw-a: ${tpl.swatchPrimary}; --sw-b: ${tpl.swatchSecondary};"
                          aria-hidden="true"
                        ></span>
                        <span class="atelier-row-text">
                          <span class="atelier-row-name">${escapeHtml(tpl.name)}</span>
                          <span class="atelier-row-sub">${escapeHtml(tpl.subtitle)}</span>
                        </span>
                        <span class="atelier-row-arrow" aria-hidden="true">&#8599;</span>
                      </button>
                    `,
                  ).join('')}
                </div>
              </div>
            </section>
          </main>

          <footer class="landing-footer">
            <div class="landing-footer-left">
              <span class="brand-wordmark landing-footer-brand">Bilik</span>
              <span class="landing-footer-meta">bilik.atnan.my.id</span>
            </div>
            <div class="landing-footer-right">
              <a
                class="landing-footer-link"
                href="https://github.com/Atnan49/Bilik"
                target="_blank"
                rel="noopener noreferrer"
              >GitHub</a>
              <span class="landing-footer-meta">MIT</span>
            </div>
          </footer>
        </div>
        ${this.renderToastHtml()}
      </div>
    `;

    // Mount all 5 real procedural Canvas 2D prints inside the panoramic darkroom vitrine.
    spreadPresets.forEach((preset, idx) => {
      const host = this.root.querySelector<HTMLElement>(`[data-spread-host="${idx}"]`);
      if (!host) return;
      host.appendChild(
        this.cloneDemoCanvas(preset.layoutId, preset.templateId, 0.22, 'vitrine-canvas'),
      );
    });

    this.updateLandingTemplatePreview();
    this.setupLandingRevealMotion();

    this.root
      .querySelectorAll<HTMLButtonElement>('[data-action="start-studio"]')
      .forEach((btn) => btn.addEventListener('click', () => this.goToStep('layout')));

    this.root
      .querySelectorAll<HTMLButtonElement>('[data-action="start-upload"]')
      .forEach((btn) => btn.addEventListener('click', () => this.goToStep('capture', 'upload')));

    this.root
      .querySelectorAll<HTMLButtonElement>('[data-landing-spread-item]')
      .forEach((btn) => {
        btn.addEventListener('click', () => {
          const tplId = btn.dataset.landingSpreadItem as TemplateId | undefined;
          const layId = btn.dataset.spreadLayout as LayoutId | undefined;
          if (tplId && layId) {
            this.openStudioWithPreset(layId, tplId);
          }
        });
      });

    this.root
      .querySelectorAll<HTMLButtonElement>('[data-landing-template]')
      .forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.landingTemplate as TemplateId | undefined;
          if (!id || id === this.landingTemplateId) return;
          this.landingTemplateId = id;
          this.updateLandingTemplatePreview();
        });
      });

    this.root
      .querySelectorAll<HTMLButtonElement>('[data-landing-layout]')
      .forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.landingLayout as LayoutId | undefined;
          if (!id || id === this.landingLayoutId) return;
          this.landingLayoutId = id;
          this.updateLandingTemplatePreview();
        });
      });

    this.root
      .querySelector<HTMLButtonElement>('[data-action="use-landing-template"]')
      ?.addEventListener('click', () => {
        this.openStudioWithPreset(this.landingLayoutId, this.landingTemplateId);
      });

    if (typeof document !== 'undefined' && document.fonts?.ready) {
      void document.fonts.ready.then(() => {
        if (this.state.step === 'landing') {
          this.demoCache.clear();
          spreadPresets.forEach((preset, idx) => {
            const host = this.root.querySelector<HTMLElement>(`[data-spread-host="${idx}"]`);
            if (!host) return;
            host.innerHTML = '';
            host.appendChild(
              this.cloneDemoCanvas(preset.layoutId, preset.templateId, 0.22, 'vitrine-canvas'),
            );
          });
          this.updateLandingTemplatePreview();
        }
      });
    }
  }

  // ==================== STEP 1: PILIH LAYOUT ====================

  private renderStep1(): void {
    const selected = getLayout(this.state.layoutId);
    const filledCount = this.state.slots.filter((s) => s !== null).length;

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
          <button type="button" class="mobile-dock-secondary" data-action="open-upload-mobile">
            Atau unggah foto dari galeri
          </button>
        </div>
        ${this.renderToastHtml()}
      </div>
    `;

    // Mount crisp procedural demo strips (zero private user photos in repo).
    const heroFan = this.root.querySelector<HTMLElement>('[data-hero-fan]');
    if (heroFan) {
      const backDemo = this.getDemoCanvas('single-4', 'film-35mm', 0.24).cloneNode(
        true,
      ) as HTMLCanvasElement;
      const bctx = backDemo.getContext('2d');
      bctx?.drawImage(this.getDemoCanvas('single-4', 'film-35mm', 0.24), 0, 0);
      backDemo.className = 'hero-demo-strip hero-demo-strip--back';

      const frontDemo = this.getDemoCanvas(
        selected.id,
        DEMO_TEMPLATE_BY_LAYOUT[selected.id],
        0.24,
      ).cloneNode(true) as HTMLCanvasElement;
      const fctx = frontDemo.getContext('2d');
      fctx?.drawImage(
        this.getDemoCanvas(selected.id, DEMO_TEMPLATE_BY_LAYOUT[selected.id], 0.24),
        0,
        0,
      );
      frontDemo.className = 'hero-demo-strip hero-demo-strip--front';

      heroFan.append(backDemo, frontDemo);
    }

    for (const layout of LAYOUTS) {
      const holder = this.root.querySelector<HTMLElement>(`[data-demo-slot="${layout.id}"]`);
      if (!holder) continue;
      const source = this.getDemoCanvas(layout.id, DEMO_TEMPLATE_BY_LAYOUT[layout.id], 0.16);
      const clone = document.createElement('canvas');
      clone.width = source.width;
      clone.height = source.height;
      clone.getContext('2d')?.drawImage(source, 0, 0);
      holder.appendChild(clone);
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
              <p class="tray-hint">Ketuk slot untuk memilih, mengulang, atau mengganti foto.</p>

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
        // Rear cameras disable mirror automatically so text/signs stay readable; user can override.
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
        this.cancelRunningSession();
        const { state: cleared, removedSlots } = clearAllSlots(this.state);
        disposePhotoSlots(removedSlots);
        this.filterThumbCache = null;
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

    const grid = this.root.querySelector<HTMLElement>('[data-slot-grid]');
    if (grid) {
      grid.innerHTML = this.state.slots
        .map((slot, idx) => {
          const isActive = idx === this.state.activeSlotIndex;
          const cls = [
            'slot-tile',
            slot ? 'slot-tile--filled' : '',
            isActive ? 'slot-tile--active' : '',
          ]
            .filter(Boolean)
            .join(' ');
          if (slot) {
            return `
              <button
                type="button"
                class="${cls}"
                data-select-slot="${idx}"
                aria-label="Slot ${idx + 1} terisi${isActive ? ', sedang dipilih' : ''}"
              >
                <img class="slot-tile-img" src="${escapeHtml(slot.image.previewUrl)}" alt="Foto slot ${idx + 1}" />
                <span class="slot-badge ${isActive ? 'slot-badge--active' : ''}">${idx + 1}</span>
                <span class="slot-retake-tag">Ulangi</span>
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
          if (!Number.isNaN(idx)) {
            this.state = { ...this.state, activeSlotIndex: idx };
            this.renderSlotTray();
            this.syncCameraUi();
          }
        });
      });
    }

    const actionPanel = this.root.querySelector<HTMLElement>('[data-slot-actions]');
    const activeSlot = this.state.slots[this.state.activeSlotIndex] ?? null;
    if (actionPanel) {
      if (activeSlot) {
        actionPanel.hidden = false;
        actionPanel.innerHTML = `
          <span class="slot-action-label">Slot ${this.state.activeSlotIndex + 1}</span>
          <div class="slot-action-btns">
            <button type="button" class="slot-mini-btn" data-slot-op="retake">Ulangi</button>
            <button type="button" class="slot-mini-btn" data-slot-op="replace">Ganti</button>
            <button type="button" class="slot-mini-btn slot-mini-btn--danger" data-slot-op="delete">Hapus</button>
          </div>
        `;
        actionPanel
          .querySelector<HTMLButtonElement>('[data-slot-op="retake"]')
          ?.addEventListener('click', () => {
            if (this.state.captureMode !== 'camera') {
              this.setCaptureMode('camera');
            }
            this.showToast(`Slot ${this.state.activeSlotIndex + 1} siap difoto ulang.`);
          });
        actionPanel
          .querySelector<HTMLButtonElement>('[data-slot-op="replace"]')
          ?.addEventListener('click', () => {
            this.singleSlotReplaceIndex = this.state.activeSlotIndex;
            this.root.querySelector<HTMLInputElement>('[data-single-file-input]')?.click();
          });
        actionPanel
          .querySelector<HTMLButtonElement>('[data-slot-op="delete"]')
          ?.addEventListener('click', () => {
            const { state: next, removed } = clearSlotPhoto(
              this.state,
              this.state.activeSlotIndex,
            );
            disposePhotoSlot(removed);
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
      disposePhotoSlot(replaced);
      this.basePrintCache = null;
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
      const delaySec = immediateWhenZero ? this.state.timerSeconds : Math.max(1, this.state.timerSeconds);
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
      // All slots are filled; retake currently highlighted slot once.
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
          // Enforce 1500ms pose beat on Langsung so auto-session never burst-fires 8 frames in <1s.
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
    let filled = 0;
    let skippedOverflow = 0;
    let rejectedCount = 0;
    let firstError = '';

    for (const file of files) {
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
        const photo = makePhotoSlot(decoded);
        const { state: next, replaced } = setSlotPhoto(this.state, targetSlot, photo);
        disposePhotoSlot(replaced);
        this.state = next;
        filled += 1;
      } catch (err) {
        rejectedCount += 1;
        if (!firstError) {
          firstError = `${file.name}: ${
            err instanceof Error ? err.message : 'Gagal membaca file gambar.'
          }`;
        }
      }
    }

    const parts: string[] = [];
    if (filled > 0) parts.push(`${filled} foto berhasil ditambahkan.`);
    if (skippedOverflow > 0) parts.push(`${skippedOverflow} foto berlebih dilewati karena semua slot penuh.`);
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
    const check = validateImageFile(file);
    if (!check.ok) {
      this.uploadFeedback = { text: check.reason, isError: true };
      this.syncUploadFeedbackUi();
      this.showToast(check.reason);
      return;
    }

    try {
      const decoded = await this.decodeFile(file);
      const photo = makePhotoSlot(decoded);
      const { state: next, replaced } = setSlotPhoto(this.state, slotIndex, photo);
      disposePhotoSlot(replaced);
      this.state = next;
      this.renderSlotTray();
      this.syncCameraUi();
      this.showToast(`Foto pada Slot ${slotIndex + 1} berhasil diganti.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal membaca file gambar.';
      this.uploadFeedback = { text: msg, isError: true };
      this.syncUploadFeedbackUi();
      this.showToast(msg);
    }
  }

  // ==================== STEP 3: BINGKAI, FILTER, STIKER & UNDUH ====================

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
                <span class="preview-spec-pill">
                  ${escapeHtml(layout.sizeLabel)} / PNG 300 DPI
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

            <aside class="inspector-card" aria-label="Pengaturan bingkai, filter, dan stiker">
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
                  >Bingkai</button>
                  <button
                    type="button"
                    role="tab"
                    id="tab-filter"
                    aria-controls="inspector-tabpanel"
                    class="inspector-tab-btn"
                    data-editor-tab="filter"
                    aria-selected="${this.state.editorTab === 'filter'}"
                  >Filter</button>
                  <button
                    type="button"
                    role="tab"
                    id="tab-sticker"
                    aria-controls="inspector-tabpanel"
                    class="inspector-tab-btn"
                    data-editor-tab="sticker"
                    aria-selected="${this.state.editorTab === 'sticker'}"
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
                <button type="button" class="btn btn-primary" data-action="download-png">
                  Unduh Hasil PNG (${layout.canvasWidth === 1200 ? '4R' : 'Strip'} / 300 DPI)
                </button>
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

    if (typeof document !== 'undefined' && document.fonts?.ready) {
      void document.fonts.ready.then(() => {
        if (this.state.step === 'editor') {
          this.basePrintCache = null;
          this.scheduleCanvasRender();
        }
      });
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
      const activeTemplate = getTemplate(this.state.templateId);
      const todayStamp = formatDateStamp();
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
            <span>Teks &amp; Cap Tanggal</span>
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

    // Tab: Stiker
    const layout = getLayout(this.state.layoutId);
    const selectedSticker =
      this.state.stickers.find((s) => s.id === this.state.selectedStickerId) ?? null;
    const activeColor = selectedSticker?.color ?? this.state.stickerColor;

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
            <span>Pilih Bentuk Stiker</span>
            <span class="inspector-section-value">${this.state.stickers.length} terpasang</span>
          </p>
          <div class="sticker-palette-grid">
            ${STICKER_CATALOG.map(
              (def) => `
                <button
                  type="button"
                  class="sticker-btn"
                  data-add-sticker="${def.kind}"
                  aria-label="Tambah stiker ${escapeHtml(def.label)}"
                >
                  <span data-sticker-icon="${def.kind}" aria-hidden="true"></span>
                  <span>${escapeHtml(def.label)}</span>
                </button>
              `,
            ).join('')}
          </div>
        </div>

        <div>
          <p class="inspector-section-label"><span>Warna Stiker Vektor</span></p>
          <div class="swatch-row">
            ${STICKER_COLORS.map(
              (swatch) => `
                <button
                  type="button"
                  class="color-swatch-btn"
                  data-sticker-color="${swatch.hex}"
                  aria-pressed="${activeColor === swatch.hex}"
                  aria-label="Pilih warna ${escapeHtml(swatch.label)}"
                >
                  <span class="color-swatch-dot" style="background: ${swatch.hex};" aria-hidden="true"></span>
                </button>
              `,
            ).join('')}
          </div>
        </div>

        <div>
          <p class="inspector-section-label"><span>Emoji atau Teks Singkat</span></p>
          <form class="custom-emoji-form" data-custom-sticker-form>
            <input
              type="text"
              class="custom-emoji-input"
              maxlength="12"
              placeholder="Tambah emoji atau kata..."
              aria-label="Masukkan emoji atau kata singkat"
              data-custom-sticker-input
            />
            <button type="submit" class="btn btn-secondary">Tambah</button>
          </form>
        </div>

        ${
          selectedSticker
            ? `
              <div class="sticker-editor-box" data-selected-sticker-box>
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
                <p class="sticker-tip">Seret stiker langsung pada pratinjau atau gunakan tombol panah keyboard untuk geser halus.</p>
              </div>
            `
            : `<p class="sticker-tip">Ketuk salah satu bentuk atau masukkan emoji untuk menempel stiker ke bingkai.</p>`
        }

        ${
          this.state.stickers.length > 0
            ? `<button type="button" class="btn btn-secondary" data-action="clear-stickers">Hapus Semua Stiker</button>`
            : ''
        }
      </div>
    `;

    // Paint crisp miniature vector icons inside each sticker button.
    for (const def of STICKER_CATALOG) {
      const host = panel.querySelector<HTMLElement>(`[data-sticker-icon="${def.kind}"]`);
      if (!host) continue;
      const dataUrl = createStickerIconCanvas(def.kind, this.state.stickerColor);
      if (dataUrl) {
        const img = document.createElement('img');
        img.src = dataUrl;
        img.alt = '';
        img.width = 34;
        img.height = 34;
        host.appendChild(img);
      }
    }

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

    panel.querySelectorAll<HTMLButtonElement>('[data-add-sticker]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const kind = btn.dataset.addSticker as StickerKind | undefined;
        if (!kind) return;
        this.state = addSticker(this.state, kind);
        this.renderEditorTabPanel();
        this.scheduleCanvasRender();
      });
    });

    panel.querySelectorAll<HTMLButtonElement>('[data-sticker-color]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const hex = btn.dataset.stickerColor;
        if (!hex) return;
        let next: AppState = { ...this.state, stickerColor: hex };
        if (next.selectedStickerId) {
          next = updateSticker(next, next.selectedStickerId, { color: hex });
        }
        this.state = next;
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
          this.showToast('Ketik emoji atau teks singkat terlebih dahulu.');
          return;
        }
        this.state = addSticker(this.state, 'custom-text', value);
        this.renderEditorTabPanel();
        this.scheduleCanvasRender();
      });

    panel.querySelector<HTMLInputElement>('[data-sticker-scale]')?.addEventListener('input', (e) => {
      if (!this.state.selectedStickerId) return;
      const scale = Number((e.currentTarget as HTMLInputElement).value);
      this.state = updateSticker(this.state, this.state.selectedStickerId, { scale });
      const valEl = panel.querySelector<HTMLElement>('[data-scale-val]');
      if (valEl) valEl.textContent = `${scale.toFixed(1)}x`;
      this.scheduleCanvasRender();
    });

    panel
      .querySelector<HTMLInputElement>('[data-sticker-rotate]')
      ?.addEventListener('input', (e) => {
        if (!this.state.selectedStickerId) return;
        const rotation = Number((e.currentTarget as HTMLInputElement).value);
        this.state = updateSticker(this.state, this.state.selectedStickerId, { rotation });
        const valEl = panel.querySelector<HTMLElement>('[data-rotate-val]');
        if (valEl) valEl.textContent = `${rotation}°`;
        this.scheduleCanvasRender();
      });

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
      const valueEl = this.root.querySelector<HTMLElement>('.inspector-section-value');
      if (valueEl) valueEl.textContent = activeTpl.name;
      this.root.querySelectorAll<HTMLButtonElement>('[data-template-id]').forEach((btn) => {
        const isCurrent = btn.dataset.templateId === this.state.templateId;
        btn.setAttribute('aria-pressed', String(isCurrent));
        if (isCurrent && typeof btn.scrollIntoView === 'function') {
          btn.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        }
      });
    }
  }

  private selectTemplateWithSync(id: TemplateId, slideDir: 'left' | 'right' | null): void {
    this.state = { ...this.state, templateId: id };
    this.syncCarouselMeta();
    this.scheduleCanvasRender();

    const activeSlot = this.root.querySelector<HTMLElement>('[data-carousel-active]');
    if (activeSlot && slideDir) {
      activeSlot.classList.remove('carousel-enter-left', 'carousel-enter-right');
      // Force reflow so rapid swipes replay the crisp directional slide transition cleanly.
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
        if (Date.now() < this.suppressPeekClickUntil) return;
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
        if (!tab || tab === this.state.editorTab) return;
        this.state = { ...this.state, editorTab: tab };
        this.root.querySelectorAll<HTMLButtonElement>('[data-editor-tab]').forEach((el) => {
          el.setAttribute('aria-selected', String(el.dataset.editorTab === tab));
        });
        this.renderEditorTabPanel();
      });
    });

    this.root
      .querySelector<HTMLButtonElement>('[data-action="download-png"]')
      ?.addEventListener('click', () => void this.handleExportPng('download'));

    this.root
      .querySelector<HTMLButtonElement>('[data-action="share-or-copy"]')
      ?.addEventListener('click', () => void this.handleExportPng('share'));

    this.root
      .querySelector<HTMLButtonElement>('[data-action="new-session"]')
      ?.addEventListener('click', () => this.handleResetSession());

    const carousel = this.root.querySelector<HTMLElement>('[data-frame-carousel]');
    const canvas = this.root.querySelector<HTMLCanvasElement>('[data-preview-canvas]');
    if (carousel && canvas) {
      this.bindCarouselAndStickerPointers(carousel, canvas);
    }
  }

  private bindCarouselAndStickerPointers(carousel: HTMLElement, canvas: HTMLCanvasElement): void {
    const track = carousel.querySelector<HTMLElement>('[data-carousel-track]');
    this.clearCarouselGestureState();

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
      if (this.state.stickers.length === 0) return null;
      const pos = getNormalizedPosFromClient(clientX, clientY);
      if (!pos) return null;
      const layout = getLayout(this.state.layoutId);
      const hit = hitTestStickerInstance(
        this.state.stickers,
        layout,
        pos.nx,
        pos.ny,
        this.state.mirrorStickersOnTwin,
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

        // Prevent accidental browser Back/Forward history navigation on horizontal trackpad swipes.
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
        if (now < wheelLockedUntil) {
          return;
        }

        wheelAccumX += delta;

        if (track) {
          const previewShift = Math.max(-72, Math.min(72, -wheelAccumX * 0.65));
          track.classList.add('frame-carousel-track--dragging');
          track.style.transform = `translate3d(${previewShift}px, 0, 0)`;
        }

        if (Math.abs(wheelAccumX) >= 46) {
          const stepDir: -1 | 1 = wheelAccumX > 0 ? 1 : -1;
          wheelAccumX = 0;
          // Gate trackpad inertial coasting so one deliberate flick advances cleanly by one frame.
          wheelLockedUntil = now + 320;
          resetTrackOffset();
          this.stepTemplate(stepDir);
        }
      },
      { passive: false },
    );

    // 2. Native mobile 1-finger touch swipe (reliable on iOS Safari & Android while keeping vertical page scroll).
    carousel.addEventListener(
      'touchstart',
      (e) => {
        if (e.touches.length !== 1 || this.dragState) return;
        const touch = e.touches[0];
        if (!touch) return;

        // Yield to sticker dragging when finger lands directly on a sticker inside the active canvas.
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
            // Vertical scroll intent: release immediately so the page scrolls naturally.
            this.touchSwipeState = null;
            return;
          }
          swipe.active = true;
          track?.classList.add('frame-carousel-track--dragging');
        }

        // Horizontal gesture locked: prevent iOS rubber-band drift and edge-back hijack.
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
        this.stepTemplate(swipe.dx < 0 ? 1 : -1);
      }
    };

    carousel.addEventListener('touchend', finishTouchSwipe, { passive: true });
    carousel.addEventListener('touchcancel', finishTouchSwipe, { passive: true });

    // 3. Pointer events for sticker dragging (all pointer types) and mouse/pen horizontal drag swipe.
    carousel.addEventListener('pointerdown', (e) => {
      const targetEl = e.target as HTMLElement | null;

      // Priority 1: if user pressed directly on a sticker inside the active canvas, drag the sticker.
      if (targetEl === canvas && this.state.stickers.length > 0) {
        const stickerHit = hitTestStickerAt(e.clientX, e.clientY);
        if (stickerHit) {
          const { hit, pos } = stickerHit;
          const item = hit.item;
          this.state = { ...this.state, selectedStickerId: item.id };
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
          if (this.state.editorTab === 'sticker') {
            this.renderEditorTabPanel();
          }
          this.scheduleCanvasRender();
          return;
        }
      }

      // Touch carousel swipes are owned by native Touch Events above so mobile never double-fires.
      if (e.pointerType === 'touch') return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;

      // Priority 2: horizontal pointer drag anywhere across the carousel (including peeking frames).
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
        this.state = updateSticker(this.state, this.dragState.stickerId, {
          nx: this.dragState.startItemNx + (pos.nx - this.dragState.startPointerNx),
          ny: this.dragState.startItemNy + (pos.ny - this.dragState.startPointerNy),
        });
        this.scheduleCanvasRender();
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
        this.stepTemplate(swipe.dx < 0 ? 1 : -1);
      } else if (!swipe.active && this.state.selectedStickerId !== null) {
        // Simple tap on empty canvas area deselects any active sticker.
        this.state = { ...this.state, selectedStickerId: null };
        if (this.state.editorTab === 'sticker') this.renderEditorTabPanel();
        this.scheduleCanvasRender();
      }
    };

    carousel.addEventListener('pointerup', finishGesture);
    carousel.addEventListener('pointercancel', finishGesture);
  }

  private getBasePrintCanvas(dateText: string | null): HTMLCanvasElement {
    const slotKey = this.state.slots.map((s) => s?.id ?? '').join(',');
    const key = `${this.state.layoutId}|${this.state.templateId}|${this.state.filterId}|${slotKey}|${this.state.title}|${dateText ?? ''}`;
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
      filteredSlotCache: this.filteredSlotCache,
    });
    this.basePrintCache = { key, canvas: baseCanvas };
    return baseCanvas;
  }

  private scheduleCanvasRender(): void {
    if (this.rafRenderId !== null) return;
    const renderNow = () => {
      this.rafRenderId = null;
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

      // Paint lightweight peeking prev & next frames so users see live results as they swipe!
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
    const dlBtn = this.root.querySelector<HTMLButtonElement>('[data-action="download-png"]');
    const shareBtn = this.root.querySelector<HTMLButtonElement>('[data-action="share-or-copy"]');
    if (dlBtn) {
      dlBtn.disabled = busy;
      dlBtn.setAttribute('aria-busy', String(busy));
    }
    if (shareBtn) {
      shareBtn.disabled = busy;
      shareBtn.setAttribute('aria-busy', String(busy));
    }
  }

  private async handleExportPng(action: 'download' | 'share'): Promise<void> {
    if (this.isExporting) return;
    this.isExporting = true;
    this.setExportButtonsBusy(true);

    try {
      const dateText = this.state.showDate ? formatDateStamp() : null;
      const filename = buildExportFilename(this.state.layoutId);

      // Build PNG synchronously off cached base printout so Safari user-gesture stays fresh.
      const buildBlob = async (): Promise<Blob> => {
        const baseCanvas = this.getBasePrintCanvas(dateText);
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
            stickers: this.state.stickers,
            selectedStickerId: null,
            mirrorStickersOnTwin: this.state.mirrorStickersOnTwin,
            includeSelection: false,
          },
          baseCanvas,
        );
        return canvasToPngBlob(exportCanvas);
      };

      if (action === 'download') {
        const blob = await buildBlob();
        downloadBlob(blob, filename);
        this.showToast(`PNG 300 DPI tersimpan (${filename}).`);
        return;
      }

      const blobPromise = buildBlob();
      const outcome = await shareOrCopyPng(blobPromise, filename);
      if (outcome === 'shared') {
        this.showToast('Berhasil dibagikan. Pilih Save Image untuk menyimpan ke Galeri.');
      } else if (outcome === 'copied') {
        this.showToast('Hasil foto berhasil disalin ke clipboard.');
      } else if (outcome === 'cancelled') {
        this.showToast('Berbagi dibatalkan.');
      } else {
        const blob = await blobPromise;
        downloadBlob(blob, filename);
        this.showToast('Browser tidak mendukung salin/bagi langsung; PNG langsung diunduh.');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal mengekspor gambar PNG.';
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
      } else if (this.state.step === 'editor' && this.state.selectedStickerId) {
        this.state = { ...this.state, selectedStickerId: null };
        if (this.state.editorTab === 'sticker') this.renderEditorTabPanel();
        this.scheduleCanvasRender();
      }
      return;
    }

    if (isTyping || isTabControl || this.state.step !== 'editor') {
      return;
    }

    // When no sticker is selected on Step 3, ArrowLeft / ArrowRight slide cleanly between frames.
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
      this.scheduleCanvasRender();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      this.state = updateSticker(this.state, selected.id, { nx: selected.nx + delta });
      this.scheduleCanvasRender();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      this.state = updateSticker(this.state, selected.id, { ny: selected.ny - delta });
      this.scheduleCanvasRender();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      this.state = updateSticker(this.state, selected.id, { ny: selected.ny + delta });
      this.scheduleCanvasRender();
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      this.state = removeSticker(this.state, selected.id);
      if (this.state.editorTab === 'sticker') this.renderEditorTabPanel();
      this.scheduleCanvasRender();
    }
  }
}
