# Bilik Photobooth Web App Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build and verify Bilik (`bilik.atnan.my.id`), a client-side iOS-crafted retro-modern photobooth web app with 5 selectable strip layouts, live camera + gallery upload, 8 procedural Canvas 2D frame templates, 4 pixel-level photo filters, 12 vector stickers + custom emoji decoration, 300 DPI PNG export + iOS Share Sheet, hosted cleanly on `https://github.com/Atnan49/Bilik.git` with a production-only `main` branch and structured `develop` + `feat/*` branches.

**Architecture:** Zero-runtime-dependency Vite + Vanilla TypeScript SPA with strict separation between pure testable domain modules (`layouts`, `filters`, `templates`, `stickers`, `renderer`, `state`) and browser hardware/DOM adapters (`camera`, `media`, `exporter`, `app`). All image composition runs locally on HTML5 Canvas 2D at exact 300 DPI print dimensions (`1200x1800` / `600x1800`) and deploys as static `dist/` assets on Vercel.

**Tech Stack:** Vite 6, TypeScript 5 (strict mode), Vitest 3, HTML5 Canvas 2D, MediaDevices (`getUserMedia`), Pointer Events, Web Audio API, Web Share / Clipboard API, GitHub Actions CI, Vercel static hosting.

**Spec:** `docs/superpowers/specs/2026-12-01-bilik-photobooth-design.md`

## Global Constraints

- Zero runtime npm dependencies (`dependencies` empty in `package.json`; only `vite`, `typescript`, `vitest`, `jsdom` in `devDependencies`).
- 100% browser-local image processing; zero network calls carrying user photos.
- All 5 layouts render at exact 300 DPI print pixel sizes (`1200x1800` or `600x1800`) with center-crop cover scaling (never stretched).
- All 4 photo filters (`original`, `flash`, `warm`, `bw`) run via deterministic `ImageData` pixel math + Canvas radial vignette (never Safari-flaky `ctx.filter`).
- Apple WebKit / iOS Safari compliance: `<video playsinline muted autoplay>`, `100dvh` + `env(safe-area-inset-bottom)`, `navigator.share({ files })` Save-to-Photos support with desktop Clipboard fallback, explicit `ImageBitmap.close()` / `URL.revokeObjectURL()` cleanup.
- Antislop Hard Gate compliance: zero em dashes (`—`) in UI copy, WCAG AA contrast (`#1D1D1F`/`#5E5E63` on `#F4F3EF`/`#FFFFFF`, `#F5F5F7`/`#AEAEB2`/`#F5C451` on `#0A0A0C`/`#1C1C1E`, `#FFFFFF` on `#C92A2A`), `>= 44x44px` mobile touch targets, `cursor: pointer`, visible `:focus-visible`, keyboard operability (`Tab`, `Enter`, `Space`, `Escape`, Arrow nudge for stickers), `prefers-reduced-motion: reduce`, explicit empty/loading/error states.
- Git branching rule: `main` contains production-ready releases only; active development branches off `develop` via focused `feat/*` branches merged `--no-ff` into `develop`, then promoted to `main` only after full tests, build, and click-through verification pass.

## Review Focus

The five real-world input/failure cases most likely to bite users, each pinned by a dedicated test in its owning task:

1. **Non-4:3 portrait or ultra-wide phone photos (e.g. 9:16 selfie or 21:9 crop):** Cover-crop math must stay inside source bounds and preserve aspect ratio without NaN/zero dimensions or face distortion (pinned in Task 2).
2. **Switching layout mid-session after already capturing photos (e.g. 8-slot -> 4-slot or 4-slot -> 8-slot):** Preserves existing photos up to the smaller slot count, revokes trimmed media cleanly, and recalculates active slot index without crashing (pinned in Task 4).
3. **Auto-session with `Timer = Langsung (0 dtk)` and non-contiguous empty slots (e.g. slot 5 selected while slot 2 is empty):** Wraps around to capture all remaining empty slots with a minimum `1500ms` pose interval rather than burst-firing all slots in <1s, and halts cleanly on cancel (pinned in Task 4).
4. **Oversized (>20 MB), non-image, or excess batch-uploaded files (e.g. uploading 12 files into a 4-slot layout):** Rejects invalid/oversized files with clear Indonesian error messages, caps filled slots cleanly, and reports skipped excess count without corrupting existing slots (pinned in Task 4).
5. **Stickers dragged near/beyond printout edges or mirrored across `double-4-twin`:** Normalized coordinates clamp safely to `[0.04, 0.96]`, twin-strip mirroring maps left-half `nx in [0, 0.5)` cleanly to `nx + 0.5` (and right-half to `nx - 0.5`), and selection rings never appear in exported PNG renders (pinned in Task 5).

---

## File Map

| Path | Responsibility |
|---|---|
| `.gitignore`, `.editorconfig`, `LICENSE`, `README.md` | Professional repository metadata, MIT license, documentation, branching guide |
| `.github/workflows/ci.yml` | GitHub Actions CI (`typecheck`, `test`, `build` on `main` & `develop` pushes/PRs) |
| `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `public/favicon.svg` | Vite + strict TS + Vitest config, semantic HTML shell (`lang="id"`), Google Fonts (`Inter`, `Playfair Display`, `Great Vibes`, `IBM Plex Mono`) |
| `src/types.ts` | Shared immutable domain interfaces (`LayoutId`, `TemplateId`, `FilterId`, `StickerItem`, `PhotoSlot`, `AppState`) |
| `src/layouts.ts` | Declarative definitions for all 5 layouts (`double-8`, `double-4-twin`, `single-4`, `single-3`, `grid-2x2`) + `computeCoverCrop` |
| `src/filters.ts` | Deterministic pixel-level `ImageData` transforms (`original`, `flash`, `warm`, `bw`) + vignette parameters |
| `src/templates.ts` | Metadata & Canvas 2D procedural painters for all 8 frame templates + double-strip `x=600` cut guide |
| `src/stickers.ts` | 12 crisp Canvas 2D vector sticker painters, 6 color swatches, custom emoji/text painter, hit-testing, coordinate clamping & `double-4-twin` mirroring |
| `src/renderer.ts` | Full 300 DPI print compositor + live filter thumbnail generator + procedural demo sample strip generator (no personal photos in repo) |
| `src/state.ts` | Pure session state machine (layout switching guard, slot fill/retake/delete, wrap-around empty slot cursor, auto-session delay rules, sticker CRUD) |
| `src/media.ts` | File validation (`<= 20 MB`, image MIME), EXIF-safe image decode (`createImageBitmap` / `HTMLImageElement`), media resource disposal |
| `src/camera.ts` | `getUserMedia` lifecycle (`playsinline`, `facingMode`, WYSIWYG mirror capture), countdown + freeze timer loop, Web Audio shutter click, `pagehide`/`visibilitychange` track teardown |
| `src/exporter.ts` | Full-res PNG blob export, filename generator, native `navigator.share({ files })` iOS Save-to-Photos with Clipboard PNG fallback |
| `src/styles/main.css` | V3 iOS Retro Moderen design tokens, ceramic/obsidian surfaces, continuous rounded cards, 3-band responsive layout (`<640px`, `640-1099px`, `>=1100px`), safe-area insets, `:focus-visible`, `prefers-reduced-motion` |
| `src/app.ts`, `src/main.ts` | Interactive 3-step DOM controller, direct pointer/touch sticker dragging, keyboard accessibility (`Escape` cancel, Arrow sticker nudge), live status announcements |

---

## Branching Workflow

1. **Task 1 (Repo Foundation):** Initialize git repo linked to `origin` (`https://github.com/Atnan49/Bilik.git`), establish clean `develop` branch (keep `main` untouched until the verified `v1.0.0` release merge in Task 7 so `main` never receives unfinished commits).
2. **Task 2 (`feat/core-canvas-engine`):** Layouts, cover-crop, 4 filters, 8 templates, renderer -> TDD tests pass -> merge `--no-ff` into `develop`.
3. **Task 3 (`feat/sticker-decorator`):** 12 vector stickers + custom emoji, hit-test, clamp, twin-mirror -> TDD tests pass -> merge `--no-ff` into `develop`.
4. **Task 4 (`feat/camera-and-upload`):** Pure session state machine, file upload validator/decoder, iOS-safe camera controller, exporter -> TDD tests pass -> merge `--no-ff` into `develop`.
5. **Task 5 (`feat/ios-retro-ui`):** V3 iOS Retro Moderen CSS, HTML shell, 3-step interactive app controller, pointer/touch sticker drag, responsive & a11y polish -> tests + build pass -> merge `--no-ff` into `develop`.
6. **Task 6 (`chore/ci-and-docs`):** GitHub Actions CI, professional `README.md`, `LICENSE`, `CONTRIBUTING.md`, full live browser click-through verification & Antislop Delivery Gate -> merge `--no-ff` into `develop`.
7. **Task 7 (Production Release `release/v1.0.0` -> `main`):** Final full verification (`typecheck`, `test`, `build`, browser check) -> merge `--no-ff` into `main` -> annotated tag `v1.0.0` -> push `main`, `develop`, feature history, and tags to `https://github.com/Atnan49/Bilik.git`.

---

### Task 1: Repository Foundation, Git Branch Setup & Vite Toolchain

**Branch:** `develop` (seeded cleanly; `main` reserved for verified `v1.0.0` release in Task 7)

**Files:**
- Create: `.gitignore`, `.editorconfig`, `LICENSE`, `package.json`, `tsconfig.json`, `vite.config.ts`, `public/favicon.svg`, `src/types.ts`

**Interfaces:**
- Produces: `LayoutId`, `TemplateId`, `FilterId`, `StickerKind`, `StickerItem`, `PhotoSlot`, `SlotRect`, `LayoutSpec`, `TemplateSpec`, `CameraTimerSeconds`, `CaptureMode`, `EditorTab`, `StepId` in `src/types.ts`.

- [ ] **Step 1: Initialize Git repository on `develop` and configure `origin`**
  Run `git init -b develop`, `git remote add origin https://github.com/Atnan49/Bilik.git`. Confirm `git branch --show-current` prints `develop` and `git remote -v` points to `https://github.com/Atnan49/Bilik.git`.
- [ ] **Step 2: Create project configuration & foundation files**
  Write `.gitignore`, `.editorconfig`, `LICENSE` (MIT, 2026 Atnan49), `package.json` (zero runtime `dependencies`; devDeps `vite`, `typescript`, `vitest`, `jsdom`; scripts `dev`, `build`, `preview`, `test`, `typecheck`), `tsconfig.json` (`strict: true`, `noUncheckedIndexedAccess: true`), `vite.config.ts`, and crisp minimal SVG `public/favicon.svg` (typographic `B` monogram matching wordmark).
- [ ] **Step 3: Install devDependencies and verify toolchain**
  Run `npm install` and verify `npx tsc --version` and `npx vitest --version` exit `0`.
- [ ] **Step 4: Define shared domain types in `src/types.ts`**
  Declare all union types and interfaces listed under Produces (including normalized sticker coords `nx`, `ny`, `scale`, `rotation`, `color`, `customText?`, and `PhotoSlot` with `id`, `bitmap`, `previewUrl`, `width`, `height`).
- [ ] **Step 5: Verify `npm run typecheck` passes and commit foundation on `develop`**
  Commit `docs/superpowers/specs/2026-12-01-bilik-photobooth-design.md`, `docs/superpowers/plans/2026-12-01-bilik-photobooth.md`, and toolchain files with `chore: initialize Bilik Vite TypeScript project and specs`.

---

### Task 2: Core Canvas Engine (5 Layouts, Cover-Crop, 4 Pixel Filters, 8 Frame Templates & Renderer)

**Branch:** `feat/core-canvas-engine` (branched from `develop`)

**Files:**
- Create: `src/layouts.ts`, `src/filters.ts`, `src/templates.ts`, `src/renderer.ts`
- Test: `tests/layouts.test.ts`, `tests/filters.test.ts`, `tests/templates.test.ts`

**Interfaces:**
- Consumes: `src/types.ts`
- Produces:
  - `LAYOUTS: readonly LayoutSpec[]`, `getLayout(id: LayoutId): LayoutSpec`, `computeCoverCrop(srcW: number, srcH: number, dstW: number, dstH: number): { sx: number; sy: number; sw: number; sh: number }`
  - `FILTERS: readonly FilterSpec[]`, `applyPixelFilter(data: Uint8ClampedArray, filter: FilterId): void`, `getFilterVignetteAlpha(filter: FilterId): number`
  - `TEMPLATES: readonly TemplateSpec[]`, `getTemplate(id: TemplateId): TemplateSpec`, `drawTemplateFrame(ctx: CanvasRenderingContext2D, layout: LayoutSpec, template: TemplateSpec, title: string, dateText: string | null): void`
  - `renderStripToCanvas(canvas: HTMLCanvasElement, options: RenderStripOptions): void`, `createDemoSampleStrip(layoutId: LayoutId, templateId: TemplateId): HTMLCanvasElement`, `renderFilterThumbnail(source: CanvasImageSource, srcW: number, srcH: number, filter: FilterId, width?: number, height?: number): string`

- [ ] **Step 1: Write failing tests in `tests/layouts.test.ts`**
  Assert:
  - Exactly 5 layouts with spec dimensions (`double-8`: 1200x1800 / 8 slots, `double-4-twin`: 1200x1800 / 4 slots + `duplicateHalf: true`, `single-4`: 600x1800 / 4 slots, `single-3`: 600x1800 / 3 slots, `grid-2x2`: 1200x1800 / 4 slots).
  - Every `SlotRect` in every layout lies strictly inside `[0, canvasWidth] x [0, canvasHeight]` with zero overlapping photo slots.
  - `computeCoverCrop` handles landscape (16:9 -> 4:3), portrait phone selfie (9:16 -> 4:3), ultra-wide (21:9 -> 4:5), exact match (4:3 -> 4:3), and clamps invalid `<= 0` inputs safely without `NaN` (Review Focus #1).
- [ ] **Step 2: Run `npx vitest run tests/layouts.test.ts` and verify FAIL**
- [ ] **Step 3: Implement `src/layouts.ts` and verify tests PASS**
- [ ] **Step 4: Write failing tests in `tests/filters.test.ts`**
  Assert:
  - `original` leaves RGBA pixels untouched and alpha preserved.
  - `flash` increases luminance on mid-gray `(128, 128, 128, 255)` and keeps channels clamped in `[0, 255]`.
  - `warm` increases red relative to blue (`R > B`) on neutral gray and lifts black `(0, 0, 0, 255)`.
  - `bw` outputs equal `R === G === B` for colorful pixels `(220, 60, 40, 255)` while preserving alpha `255`.
- [ ] **Step 5: Run `npx vitest run tests/filters.test.ts` and verify FAIL**
- [ ] **Step 6: Implement `src/filters.ts` and verify tests PASS**
- [ ] **Step 7: Write failing tests in `tests/templates.test.ts`**
  Assert:
  - Exactly 8 templates matching spec IDs (`box-polka`, `marun-polka`, `film-35mm`, `checker-retro`, `garis-studio`, `kartu-pos`, `zine-editorial`, `minimal-galeri`).
  - Every template invokes Canvas 2D drawing calls cleanly across all 5 layouts (using a lightweight recording 2D context mock), draws center cut guide at `x = 600` on same-background double-strip templates, and hides flanking title dots when `title.trim() === ''`.
- [ ] **Step 8: Run `npx vitest run tests/templates.test.ts` and verify FAIL**
- [ ] **Step 9: Implement `src/templates.ts` and `src/renderer.ts` (including procedural demo sample artwork so zero private user photos enter the repo)**
- [ ] **Step 10: Run full `npm test` + `npm run typecheck`, verify PASS, commit on `feat/core-canvas-engine`, and merge `--no-ff` into `develop`**

---

### Task 3: Cute Vector Stickers & Custom Emoji Decorator Engine

**Branch:** `feat/sticker-decorator` (branched from `develop`)

**Files:**
- Create: `src/stickers.ts`
- Modify: `src/renderer.ts` (invoke sticker render pass on top of photos/frame; preview-only selection ring excluded when `includeSelection: false`)
- Test: `tests/stickers.test.ts`

**Interfaces:**
- Consumes: `src/types.ts`, `src/layouts.ts`
- Produces:
  - `STICKER_CATALOG: readonly StickerDefinition[]` (12 built-in vector shapes)
  - `STICKER_COLORS: readonly StickerColorOption[]` (6 curated pastel/retro colors)
  - `clampStickerCoord(v: number): number` (clamps to `[0.04, 0.96]`)
  - `expandStickersForRender(stickers: readonly StickerItem[], layout: LayoutSpec, mirrorTwin: boolean): readonly RenderStickerInstance[]`
  - `hitTestSticker(stickers: readonly StickerItem[], layout: LayoutSpec, nx: number, ny: number): string | null`
  - `drawStickers(ctx: CanvasRenderingContext2D, stickers: readonly StickerItem[], layout: LayoutSpec, options: { mirrorTwin: boolean; selectedId: string | null; includeSelection: boolean }): void`

- [ ] **Step 1: Write failing tests in `tests/stickers.test.ts`**
  Assert:
  - `STICKER_CATALOG` exposes all 12 vector sticker kinds (`bow`, `heart`, `flower`, `cherry`, `butterfly`, `crown`, `sparkle`, `star`, `cloud`, `glasses`, `stamp-xoxo`, `stamp-bestie`) and `STICKER_COLORS` has 6 colors.
  - `clampStickerCoord(-0.5) === 0.04` and `clampStickerCoord(1.4) === 0.96` (Review Focus #5).
  - `expandStickersForRender` mirrors a left-half sticker at `nx = 0.22` to `nx = 0.72` (and right-half `0.78` to `0.28`) when `layout.duplicateHalf && mirrorTwin` is true, and does NOT mirror when `mirrorTwin` is false or on `double-8` / `single-4` (Review Focus #5).
  - `hitTestSticker` selects the top-most overlapping sticker and returns `null` when clicking empty space.
  - `drawStickers` draws selection indicator ONLY when `includeSelection: true`, never when `includeSelection: false` (export PNG safety).
- [ ] **Step 2: Run `npx vitest run tests/stickers.test.ts` and verify FAIL**
- [ ] **Step 3: Implement `src/stickers.ts` with crisp procedural Canvas 2D vector paths for all 12 shapes + custom emoji/text rendering, and integrate `drawStickers` into `src/renderer.ts`**
- [ ] **Step 4: Run full `npm test` + `npm run typecheck`, verify PASS, commit on `feat/sticker-decorator`, and merge `--no-ff` into `develop`**

---

### Task 4: Session State Machine, File Media Validation, iOS Camera Controller & Exporter

**Branch:** `feat/camera-and-upload` (branched from `develop`)

**Files:**
- Create: `src/state.ts`, `src/media.ts`, `src/camera.ts`, `src/exporter.ts`
- Test: `tests/state.test.ts`, `tests/media.test.ts`

**Interfaces:**
- Consumes: `src/types.ts`, `src/layouts.ts`, `src/stickers.ts`
- Produces:
  - `createInitialState(): AppState`, `selectLayout(state, layoutId): { state: AppState; removedSlots: PhotoSlot[] }`, `setSlotPhoto(state, index, photo): { state: AppState; replaced: PhotoSlot | null }`, `clearSlotPhoto(state, index): { state: AppState; removed: PhotoSlot | null }`, `clearAllSlots(state): { state: AppState; removed: PhotoSlot[] }`, `findNextEmptySlot(slots, fromIndex): number`, `getAutoSessionStepDelayMs(timerSeconds: CameraTimerSeconds): number`, `isReadyForEditor(state): boolean`, `addSticker`, `updateSticker`, `duplicateSticker`, `removeSticker`, `clearStickers` in `src/state.ts`.
  - `MAX_UPLOAD_BYTES = 20 * 1024 * 1024`, `validateImageFile(file: Pick<File, 'name' | 'type' | 'size'>): { ok: true } | { ok: false; reason: string }`, `decodeImageFile(file: File): Promise<DecodedImage>`, `disposePhotoSlot(slot: PhotoSlot | null): void` in `src/media.ts`.
  - `CameraController` in `src/camera.ts` (`start(videoEl, facingMode)`, `stop()`, `captureFrame(videoEl, mirror): Promise<DecodedImage>`, `playShutterSound()`).
  - `buildExportFilename(layoutId: LayoutId, now?: Date): string`, `canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob>`, `downloadBlob(blob: Blob, filename: string): void`, `shareOrCopyPng(blob: Blob, filename: string): Promise<'shared' | 'copied' | 'unsupported'>` in `src/exporter.ts`.

- [ ] **Step 1: Write failing tests in `tests/state.test.ts`**
  Assert:
  - Switching layout from `double-8` (6 photos filled) to `single-4` preserves first 4 photos, returns 2 trimmed `removedSlots` for disposal, and clamps `activeSlotIndex` within `[0, 3]` (Review Focus #2).
  - Switching layout from `single-3` (3 photos) to `double-8` preserves the 3 photos in slots 0..2 and appends 5 empty slots with `activeSlotIndex = 3`.
  - `findNextEmptySlot` wraps around from slot 4 to slot 1 when slot 1 is empty and slots 4..7 are filled, returning `-1` when all slots are filled (Review Focus #3).
  - `getAutoSessionStepDelayMs(0) === 1500`, `getAutoSessionStepDelayMs(3) === 3000`, `getAutoSessionStepDelayMs(5) === 5000` (Review Focus #3).
  - Sticker CRUD (`addSticker`, `duplicateSticker`, `removeSticker`, `clearStickers`) clamps coords and keeps `selectedStickerId` valid.
- [ ] **Step 2: Run `npx vitest run tests/state.test.ts` and verify FAIL**
- [ ] **Step 3: Implement `src/state.ts` and verify tests PASS**
- [ ] **Step 4: Write failing tests in `tests/media.test.ts`**
  Assert:
  - Rejects non-image MIME (`application/pdf`), rejects files > 20 MB with clear Indonesian message, accepts `image/jpeg`, `image/png`, `image/webp`, and extension-only `.heic` fallback on iOS Safari (Review Focus #4).
  - `buildExportFilename('double-8', new Date(2026, 11, 1, 18, 30, 5))` matches `bilik-double-8-20261201-183005.png`.
- [ ] **Step 5: Run `npx vitest run tests/media.test.ts` and verify FAIL**
- [ ] **Step 6: Implement `src/media.ts`, `src/camera.ts` (strict `playsinline muted autoplay`, clean track teardown, WYSIWYG mirror canvas flip, safe Web Audio shutter beep), and `src/exporter.ts` (`navigator.share({ files })` -> Clipboard fallback -> download)**
- [ ] **Step 7: Run full `npm test` + `npm run typecheck`, verify PASS, commit on `feat/camera-and-upload`, and merge `--no-ff` into `develop`**

---

### Task 5: V3 iOS Retro Moderen UI, 3-Step Interactive App & Sticker Pointer Drag

**Branch:** `feat/ios-retro-ui` (branched from `develop`)

**Files:**
- Create: `index.html`, `src/styles/main.css`, `src/app.ts`, `src/main.ts`
- Test: `tests/app.test.ts` (jsdom integration tests covering 3-step transitions, upload overflow handling, keyboard Escape cancel, sticker add/select/nudge/delete)

**Interfaces:**
- Consumes: `src/types.ts`, `src/layouts.ts`, `src/templates.ts`, `src/filters.ts`, `src/stickers.ts`, `src/renderer.ts`, `src/state.ts`, `src/media.ts`, `src/camera.ts`, `src/exporter.ts`.
- Produces: Complete mounted Bilik web application rendered into `#app`.

- [ ] **Step 1: Write `index.html` and `src/styles/main.css` matching V3 iOS Retro Moderen pixel-for-pixel**
  - Semantic landmarks (`<header>`, `<main>`, `<footer>` where appropriate), `<html lang="id">`, unique `<title>Bilik: Photobooth 4R di Browser</title>` (no em dash per R-02).
  - Load Google Fonts `Inter`, `Playfair Display`, `Great Vibes`, `IBM Plex Mono` with `display=swap` and native Apple system font fallback.
  - Implement all 3 responsive bands (`< 640px` mobile iOS layout with `100dvh` & `env(safe-area-inset-bottom)`, `640px-1099px` tablet reflow, `>= 1100px` desktop studio), `cursor: pointer` base layer (R-39), `3px` high-contrast `:focus-visible` outlines (R-32), `@media (prefers-reduced-motion: reduce)` handling, and `>= 44px` tap targets.
- [ ] **Step 2: Write failing jsdom integration tests in `tests/app.test.ts`**
  Assert:
  - Initial render shows Step 1 with all 5 layout cards, `Double Strip 4R (8 Foto)` selected, and updates CTA text when clicking `Single Strip 3-Cut` (`Buka Kamera (3 Foto)`).
  - Clicking `Unggah Saja` enters Step 2 in Upload mode; clicking `< Layout` returns to Step 1 without wiping photos.
  - Step 3 inspector tabs (`Bingkai` / `Filter` / `Stiker`) switch panels cleanly, adding a sticker shows sticker controls and increments count, and Arrow keys nudge the selected sticker.
- [ ] **Step 3: Run `npx vitest run tests/app.test.ts` and verify FAIL**
- [ ] **Step 4: Implement `src/app.ts` and `src/main.ts`**
  - Step 1: Hero demo canvas fan + 5 photo-filled demo layout cards + floating action bar (`Unggah Saja`, `Buka Kamera`).
  - Step 2: Full obsidian Pro Camera stage, `< Layout` back pill, `Kamera | Unggah Foto` segmented toggle, live 4:3/16:15/4:5 viewfinder with 3x3 grid + countdown overlay + screen flash overlay + `Batalkan Sesi` during auto-session, timer/mirror/flip pills, Apple-style shutter button, per-slot retake/replace/delete tray, multi-file drag-and-drop & file picker with excess/error feedback, and explicit camera loading/permission-denied/no-camera/non-HTTPS states with 1-click switch to Upload.
  - Step 3: Floating museum-lit live interactive `<canvas>` preview with pointer/touch sticker dragging (`touch-action: none`) + iOS Inspector with `Bingkai | Filter | Stiker` segmented tabs:
    - `Bingkai`: 8 visual template cards (4x2 desktop / scrollable strip mobile) + grouped `Judul Pita` input (`maxlength="28"`) & `Cap Tanggal` iOS toggle switch.
    - `Filter`: 4 live photo filter thumbnail cards generated from the user's own first photo (`Original`, `Flash`, `Film Hangat`, `Hitam Putih`).
    - `Stiker`: 12 crisp vector sticker buttons + 6 vector color swatches + custom emoji/short text input (`maxlength="12"`) + selected sticker controls (`Ukuran`, `Putar`, `Duplikat`, `Hapus`, `Hapus Semua`) + `Duplikat stiker ke 2 strip` toggle on `double-4-twin`.
    - Export bar: Primary `Unduh Hasil PNG (4R / 300 DPI)` + secondary `Bagikan / Simpan Foto` (or `Salin Gambar` on desktop) + `Mulai Sesi Baru`, with accessible `aria-live="polite"` status feedback.
- [ ] **Step 5: Run full `npm test`, `npm run typecheck`, and `npm run build`, verify PASS, commit on `feat/ios-retro-ui`, and merge `--no-ff` into `develop`**

---

### Task 6: Professional Repository Polish (CI, README, CONTRIBUTING) & End-to-End Verification

**Branch:** `chore/ci-and-docs` (branched from `develop`)

**Files:**
- Create: `.github/workflows/ci.yml`, `README.md`, `CONTRIBUTING.md`

- [ ] **Step 1: Add `.github/workflows/ci.yml`**
  Triggers on `push` & `pull_request` to `main` and `develop`, Node 22, runs `npm ci`, `npm run typecheck`, `npm test`, `npm run build`.
- [ ] **Step 2: Write professional `README.md` and `CONTRIBUTING.md`**
  Document Bilik (`bilik.atnan.my.id`), features (5 layouts, 8 templates, 4 filters, 12 vector stickers + custom emoji, iOS Safari compatibility), architecture map, local commands, Vercel deployment setup (`main` -> production, `develop`/PRs -> preview), and branch conventions (`main`, `develop`, `feat/*`, `fix/*`, `chore/*`).
- [ ] **Step 3: Run full live browser click-through verification & Antislop Delivery Gate**
  Start `npm run dev` locally, exercise every interactive flow across Desktop (`1440x900`), Tablet (`820x1024`), and Mobile (`390x844`):
  - Select layouts, verify zero console errors & zero horizontal overflow (`document.documentElement.scrollWidth <= window.innerWidth`).
  - Enter Step 2, verify camera state/error fallback, switch to Upload, upload real test images into slots, retake/replace/delete slot, proceed to Step 3.
  - Test all 8 frame templates, all 4 filters, edit title, toggle date, add vector + custom emoji stickers, drag/resize/rotate/delete sticker, trigger PNG download, test keyboard navigation (`Tab`, `Enter`, `Escape`).
  - Record concrete PASS evidence for every Antislop Delivery Gate rule.
- [ ] **Step 4: Commit on `chore/ci-and-docs` and merge `--no-ff` into `develop`**

---

### Task 7: Production Release (`release/v1.0.0` -> `main`) & Push to GitHub

**Branch:** `release/v1.0.0` -> `main` (production-only!)

- [ ] **Step 1: Final pre-release verification gate on `develop`**
  Run fresh `npm run typecheck`, `npm test`, and `npm run build`; verify exit code `0` and zero warnings/failures.
- [ ] **Step 2: Create `release/v1.0.0` from `develop`, create production branch `main`, merge `--no-ff`, and tag `v1.0.0`**
  - Verify `git log --graph --oneline --all` shows clean professional branch topology (`feat/*` -> `develop` -> `release/v1.0.0` -> `main`, tag `v1.0.0`).
- [ ] **Step 3: Push `develop`, `main`, and tags to `https://github.com/Atnan49/Bilik.git`**
  Verify `git ls-remote origin` confirms `refs/heads/main`, `refs/heads/develop`, and `refs/tags/v1.0.0` are live on GitHub (and set `main` as default branch if needed; note Vercel auto-deploys `main` for production and `develop` for preview!).
