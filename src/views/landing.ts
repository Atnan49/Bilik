import { getLayout } from '../layouts';
import { getTemplate, TEMPLATES } from '../templates';
import type { CaptureMode, LayoutId, StepId, TemplateId } from '../types';

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export interface LandingViewState {
  templateId: TemplateId;
  layoutId: LayoutId;
  motionPaused: boolean;
}

export interface LandingViewHost {
  readonly root: HTMLElement;
  readonly viewState: LandingViewState;
  readonly renderToastHtml: () => string;
  readonly cloneDemoCanvas: (
    layoutId: LayoutId,
    templateId: TemplateId,
    scale: number,
    className?: string,
  ) => HTMLCanvasElement;
  readonly clearDemoCache: () => void;
  readonly isLandingActive: () => boolean;
  readonly goToStep: (step: StepId, captureMode?: CaptureMode) => void;
  readonly openStudioWithPreset: (layoutId: LayoutId, templateId: TemplateId) => void;
}

const SPREAD_PRESETS: ReadonlyArray<{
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
    label: 'Kodak 35mm',
    tag: 'Single 4-Cut',
  },
  {
    layoutId: 'double-4-twin',
    templateId: 'kiss-cherries',
    slotClass: 'vitrine-print--mid-left',
    label: 'Kiss & Cherries',
    tag: '4 Kembar',
  },
  {
    layoutId: 'double-8',
    templateId: 'y2k-aura',
    slotClass: 'vitrine-print--center',
    label: 'Y2K Chrome Pop',
    tag: 'Double 4R',
  },
  {
    layoutId: 'grid-2x2',
    templateId: 'coquette-lace',
    slotClass: 'vitrine-print--mid-right',
    label: 'Berry Coquette',
    tag: 'Grid 2x2',
  },
  {
    layoutId: 'single-3',
    templateId: 'retro-os',
    slotClass: 'vitrine-print--far-right',
    label: 'Pixel OS 98',
    tag: 'Single 3-Cut',
  },
];

const ATELIER_LAYOUTS: ReadonlyArray<{ readonly id: LayoutId; readonly label: string }> = [
  { id: 'double-8', label: 'Double 4R' },
  { id: 'single-4', label: 'Single 4-Cut' },
  { id: 'grid-2x2', label: 'Kartu 2x2' },
];

export function renderLandingView(host: LandingViewHost): () => void {
  const { root, viewState } = host;
  const activeTpl = getTemplate(viewState.templateId);
  const activeLayout = getLayout(viewState.layoutId);

  const updateTemplatePreview = () => {
    const tpl = getTemplate(viewState.templateId);
    const layout = getLayout(viewState.layoutId);
    const tplIndex = TEMPLATES.findIndex((t) => t.id === tpl.id) + 1;

    const stage = root.querySelector<HTMLElement>('[data-landing-preview-stage]');
    if (stage) {
      stage.innerHTML = '';
      stage.appendChild(
        host.cloneDemoCanvas(
          viewState.layoutId,
          viewState.templateId,
          0.34,
          'atelier-showcase-canvas',
        ),
      );
    }

    const codeEl = root.querySelector<HTMLElement>('[data-landing-tpl-code]');
    if (codeEl) {
      codeEl.textContent = `NO. ${String(tplIndex).padStart(2, '0')} / ${tpl.name.toUpperCase()} / ${layout.canvasWidth} x ${layout.canvasHeight} PX`;
    }
    const nameEl = root.querySelector<HTMLElement>('[data-landing-tpl-name]');
    if (nameEl) nameEl.textContent = tpl.name;
    const subEl = root.querySelector<HTMLElement>('[data-landing-tpl-sub]');
    if (subEl) subEl.textContent = `${tpl.subtitle} / ${layout.shortLabel}`;

    root.querySelectorAll<HTMLButtonElement>('[data-landing-template]').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.dataset.landingTemplate === viewState.templateId));
    });
    root.querySelectorAll<HTMLButtonElement>('[data-landing-layout]').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.dataset.landingLayout === viewState.layoutId));
    });
  };

  root.innerHTML = `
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
          <section
            class="kinetic-hero ${viewState.motionPaused ? 'kinetic-hero--paused' : ''}"
            data-landing-hero
            aria-label="Bilik, Photobooth 4R di Browser"
          >
            <span class="crop-mark crop-mark--tl" aria-hidden="true"></span>
            <span class="crop-mark crop-mark--tr" aria-hidden="true"></span>
            <span class="crop-mark crop-mark--bl" aria-hidden="true"></span>
            <span class="crop-mark crop-mark--br" aria-hidden="true"></span>

            <div class="kinetic-spotlight" aria-hidden="true"></div>

            <div class="kinetic-reticle" aria-hidden="true">
              <svg class="kinetic-reticle-svg" viewBox="0 0 360 360" fill="none">
                <circle class="reticle-ring-outer" cx="180" cy="180" r="164" stroke="currentColor" stroke-width="1" stroke-dasharray="3 9" />
                <circle class="reticle-ring-inner" cx="180" cy="180" r="118" stroke="currentColor" stroke-width="1" />
                <line class="reticle-tick" x1="180" y1="6" x2="180" y2="26" stroke="currentColor" stroke-width="1.5" />
                <line class="reticle-tick" x1="180" y1="334" x2="180" y2="354" stroke="currentColor" stroke-width="1.5" />
                <line class="reticle-tick" x1="6" y1="180" x2="26" y2="180" stroke="currentColor" stroke-width="1.5" />
                <line class="reticle-tick" x1="334" y1="180" x2="354" y2="180" stroke="currentColor" stroke-width="1.5" />
                <path class="reticle-bracket" d="M148 134H134V148M212 134H226V148M148 226H134V212M212 226H226V212" stroke="currentColor" stroke-width="1.5" />
              </svg>
            </div>

            <div class="kinetic-stage" data-kinetic-bilik>
              <h1 class="kinetic-wordmark" aria-label="Bilik, Photobooth 4R di Browser">
                ${Array.from('Bilik')
                  .map(
                    (ch, idx) =>
                      `<span class="kinetic-char-mask" aria-hidden="true"><span class="kinetic-char" style="--char-i: ${idx};">${ch}</span></span>`,
                  )
                  .join('')}
              </h1>

              <div class="kinetic-shutter-scan" aria-hidden="true"></div>

              <div class="kinetic-film-rail" aria-hidden="true">
                <span class="kinetic-rail-tick"></span>
                <span class="kinetic-rail-line"></span>
                <span class="kinetic-rail-mark">4R / 10 x 15 CM / 300 DPI</span>
                <span class="kinetic-rail-line"></span>
                <span class="kinetic-rail-tick"></span>
              </div>
            </div>

            <div class="kinetic-actions landing-fade-up" style="--delay: 360ms;">
              <button type="button" class="btn btn-editorial-dark btn-lg" data-action="start-studio" data-hero-focus-trigger>
                <span class="editorial-shutter-dot" aria-hidden="true"></span>
                Mulai Foto
              </button>
              <button type="button" class="btn btn-editorial-outline btn-lg" data-action="start-upload">
                Unggah
              </button>
            </div>

            <div class="kinetic-bottom-bar">
              <a class="kinetic-scroll-cue" href="#koleksi" aria-label="Lihat koleksi bingkai Bilik">
                <span>Koleksi</span>
                <span class="kinetic-scroll-arrow" aria-hidden="true">&#8595;</span>
              </a>
              <button
                type="button"
                class="kinetic-motion-btn"
                data-action="toggle-hero-motion"
                aria-pressed="${viewState.motionPaused}"
                aria-label="${viewState.motionPaused ? 'Putar animasi judul' : 'Jeda animasi judul'}"
              >${viewState.motionPaused ? 'Putar Gerak' : 'Jeda Gerak'}</button>
            </div>
          </section>

          <section id="koleksi" class="editorial-vitrine reveal-item" data-reveal data-landing-spread aria-label="Koleksi cetak Bilik">
            <div class="vitrine-meta-bar" aria-hidden="true">
              <span>ARCHIVE 01 / 05</span>
              <span>10 x 15 CM / 300 DPI</span>
            </div>

            <div class="vitrine-spread">
              ${SPREAD_PRESETS.map(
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
              ).join('')}
            </div>
          </section>

          <section id="atelier" class="editorial-atelier" aria-labelledby="heading-atelier">
            <div class="atelier-head reveal-item" data-reveal>
              <h2 id="heading-atelier" class="editorial-h2">
                Bingkai <em>&amp;</em> Format.
              </h2>

              <div class="atelier-layout-switch" role="group" aria-label="Pilih format pratinjau bingkai">
                ${ATELIER_LAYOUTS.map(
                  (item) => `
                    <button
                      type="button"
                      class="atelier-layout-btn"
                      data-landing-layout="${item.id}"
                      aria-pressed="${item.id === viewState.layoutId}"
                    >${escapeHtml(item.label)}</button>
                  `,
                ).join('')}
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
                      aria-pressed="${tpl.id === viewState.templateId}"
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
      ${host.renderToastHtml()}
    </div>
  `;

  SPREAD_PRESETS.forEach((preset, idx) => {
    const hostEl = root.querySelector<HTMLElement>(`[data-spread-host="${idx}"]`);
    if (!hostEl) return;
    hostEl.appendChild(
      host.cloneDemoCanvas(preset.layoutId, preset.templateId, 0.22, 'vitrine-canvas'),
    );
  });

  updateTemplatePreview();

  const cleanups: Array<() => void> = [];
  const targets = Array.from(root.querySelectorAll<HTMLElement>('[data-reveal]'));
  const prefersReduced =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const heroEl = root.querySelector<HTMLElement>('[data-landing-hero]');
  const focusTrigger = root.querySelector<HTMLButtonElement>('[data-hero-focus-trigger]');
  if (heroEl && focusTrigger) {
    const setFocusLock = (locked: boolean) => {
      heroEl.classList.toggle('kinetic-hero--focus-lock', locked);
    };
    const onEnter = () => setFocusLock(true);
    const onLeave = () => setFocusLock(false);
    focusTrigger.addEventListener('mouseenter', onEnter);
    focusTrigger.addEventListener('mouseleave', onLeave);
    focusTrigger.addEventListener('focus', onEnter);
    focusTrigger.addEventListener('blur', onLeave);
    cleanups.push(() => {
      focusTrigger.removeEventListener('mouseenter', onEnter);
      focusTrigger.removeEventListener('mouseleave', onLeave);
      focusTrigger.removeEventListener('focus', onEnter);
      focusTrigger.removeEventListener('blur', onLeave);
    });
  }

  if (prefersReduced || typeof IntersectionObserver === 'undefined') {
    targets.forEach((el) => el.classList.add('is-visible'));
  } else {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -28px 0px' },
    );
    targets.forEach((el) => observer.observe(el));
    cleanups.push(() => observer.disconnect());

    const spreadStage = root.querySelector<HTMLElement>('[data-landing-spread]');
    const finePointer =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(pointer: fine)').matches;

    if (heroEl && finePointer) {
      let targetX = 0;
      let targetY = 0;
      let curX = 0;
      let curY = 0;
      let heroRaf: number | null = null;

      const stepHeroParallax = () => {
        if (viewState.motionPaused) {
          heroRaf = null;
          return;
        }
        curX += (targetX - curX) * 0.1;
        curY += (targetY - curY) * 0.1;
        heroEl.style.setProperty('--hx', curX.toFixed(4));
        heroEl.style.setProperty('--hy', curY.toFixed(4));
        heroEl.style.setProperty('--spot-x', `${(50 + curX * 26).toFixed(2)}%`);
        heroEl.style.setProperty('--spot-y', `${(44 + curY * 22).toFixed(2)}%`);
        if (Math.abs(targetX - curX) > 0.002 || Math.abs(targetY - curY) > 0.002) {
          heroRaf = requestAnimationFrame(stepHeroParallax);
        } else {
          heroRaf = null;
        }
      };

      const onHeroMove = (e: PointerEvent) => {
        if (viewState.motionPaused) return;
        const rect = heroEl.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;
        targetX = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width - 0.5) * 2));
        targetY = Math.max(-1, Math.min(1, ((e.clientY - rect.top) / rect.height - 0.5) * 2));
        if (heroRaf === null) {
          heroRaf = requestAnimationFrame(stepHeroParallax);
        }
      };

      const onHeroLeave = () => {
        targetX = 0;
        targetY = 0;
        if (!viewState.motionPaused && heroRaf === null) {
          heroRaf = requestAnimationFrame(stepHeroParallax);
        }
      };

      heroEl.addEventListener('pointermove', onHeroMove, { passive: true });
      heroEl.addEventListener('pointerleave', onHeroLeave, { passive: true });
      cleanups.push(() => {
        heroEl.removeEventListener('pointermove', onHeroMove);
        heroEl.removeEventListener('pointerleave', onHeroLeave);
        if (heroRaf !== null) cancelAnimationFrame(heroRaf);
      });
    }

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
      cleanups.push(() => {
        window.removeEventListener('scroll', onScroll);
        if (scrollRaf !== null) cancelAnimationFrame(scrollRaf);
      });
    }
  }

  root
    .querySelectorAll<HTMLButtonElement>('[data-action="start-studio"]')
    .forEach((btn) => btn.addEventListener('click', () => host.goToStep('layout')));

  root
    .querySelectorAll<HTMLButtonElement>('[data-action="start-upload"]')
    .forEach((btn) => btn.addEventListener('click', () => host.goToStep('capture', 'upload')));

  root
    .querySelector<HTMLButtonElement>('[data-action="toggle-hero-motion"]')
    ?.addEventListener('click', (e) => {
      viewState.motionPaused = !viewState.motionPaused;
      const hero = root.querySelector<HTMLElement>('[data-landing-hero]');
      hero?.classList.toggle('kinetic-hero--paused', viewState.motionPaused);
      if (hero && viewState.motionPaused) {
        hero.style.setProperty('--hx', '0');
        hero.style.setProperty('--hy', '0');
        hero.style.setProperty('--spot-x', '50%');
        hero.style.setProperty('--spot-y', '44%');
      }
      const btn = e.currentTarget as HTMLButtonElement;
      btn.setAttribute('aria-pressed', String(viewState.motionPaused));
      btn.setAttribute(
        'aria-label',
        viewState.motionPaused ? 'Putar animasi judul' : 'Jeda animasi judul',
      );
      btn.textContent = viewState.motionPaused ? 'Putar Gerak' : 'Jeda Gerak';
    });

  root
    .querySelectorAll<HTMLButtonElement>('[data-landing-spread-item]')
    .forEach((btn) => {
      btn.addEventListener('click', () => {
        const tplId = btn.dataset.landingSpreadItem as TemplateId | undefined;
        const layId = btn.dataset.spreadLayout as LayoutId | undefined;
        if (tplId && layId) {
          host.openStudioWithPreset(layId, tplId);
        }
      });
    });

  root
    .querySelectorAll<HTMLButtonElement>('[data-landing-template]')
    .forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.landingTemplate as TemplateId | undefined;
        if (!id || id === viewState.templateId) return;
        viewState.templateId = id;
        updateTemplatePreview();
      });
    });

  root
    .querySelectorAll<HTMLButtonElement>('[data-landing-layout]')
    .forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.landingLayout as LayoutId | undefined;
        if (!id || id === viewState.layoutId) return;
        viewState.layoutId = id;
        updateTemplatePreview();
      });
    });

  root
    .querySelector<HTMLButtonElement>('[data-action="use-landing-template"]')
    ?.addEventListener('click', () => {
      host.openStudioWithPreset(viewState.layoutId, viewState.templateId);
    });

  if (typeof document !== 'undefined' && document.fonts?.ready && document.fonts.status !== 'loaded') {
    void document.fonts.ready.then(() => {
      if (!host.isLandingActive()) return;
      host.clearDemoCache();
      SPREAD_PRESETS.forEach((preset, idx) => {
        const hostEl = root.querySelector<HTMLElement>(`[data-spread-host="${idx}"]`);
        if (!hostEl) return;
        hostEl.innerHTML = '';
        hostEl.appendChild(
          host.cloneDemoCanvas(preset.layoutId, preset.templateId, 0.22, 'vitrine-canvas'),
        );
      });
      updateTemplatePreview();
    });
  }

  return () => {
    for (const fn of cleanups) fn();
  };
}
