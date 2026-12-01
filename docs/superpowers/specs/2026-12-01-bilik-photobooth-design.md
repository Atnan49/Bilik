# Bilik (`bilik.atnan.my.id`) Design Specification

Date: 2026-12-01
Status: Ready for final user approval
Approved UI reference: `bilik_ui_preview.md` (V3 iOS Retro Moderen, Desktop 01-03 & Mobile 04-06)
Frame template reference: `bilik_frame_templates.md` (8 curated Canvas 2D frame templates)

## 1. Intent and Why

Bilik is a personal browser-based photobooth web app hosted on Vercel at `bilik.atnan.my.id`. It turns any iPhone, Android phone, tablet, or desktop browser into a self-service photobox inspired by classic Indonesian printouts (such as "Box to Box" 4R double-strip prints).

Users pick a strip layout first, capture photos directly with their device camera (countdown timer, WYSIWYG mirror, screen flash, per-slot retake) or upload existing photos from their gallery, choose from 8 distinct frame templates, 4 photo filters, custom title text, and date stamp, and save/share a print-ready 300 DPI PNG locally in the browser.

## 2. Goals, Non-Goals, and Anti-Goals

### Goals
- Support 5 selectable photobox layouts:
  1. `double-8` (`Double Strip 4R (8 Foto)`, `1200 x 1800 px`, 8 unique poses, inverted paired columns, middle title band)
  2. `double-4-twin` (`Double Strip 4 Kembar`, `1200 x 1800 px`, 4 poses duplicated left and right for cut-in-half 4R printing)
  3. `single-4` (`Single Strip 4-Cut`, `600 x 1800 px`, 4 poses, bottom title band)
  4. `single-3` (`Single Strip 3-Cut`, `600 x 1800 px`, 3 taller poses, bottom title band)
  5. `grid-2x2` (`Grid 2x2 Kartu 4R`, `1200 x 1800 px`, 4 large postcard poses, bottom title band)
- Support 8 genuinely distinct Canvas 2D frame templates (`Box Polka`, `Marun Polka`, `Roll Film 35mm`, `Catur Retro`, `Garis Studio`, `Kartu Pos`, `Zine Editorial`, `Minimalis Galeri`) that cleanly adapt to all 5 layouts.
- Support cute user-placed stickers and custom emoji/short stamp decorations on Step 3 (crisp Canvas 2D vector shapes: ribbon bow, heart, daisy flower, cherry, butterfly, crown, four-point star, cloud, retro sunglasses, and stamp labels, plus custom keyboard emoji/text stickers) with direct pointer/touch drag, scale, rotate, recolor, duplicate, and delete, rendered razor-sharp on the 300 DPI PNG export.
- Support both live device camera capture and gallery file upload seamlessly on Step 2, including mixing both in one session and replacing/retaking any individual slot.
- Deliver the approved **V3 iOS Retro Moderen** visual system across mobile (`< 640px`), tablet/small laptop (`640px-1099px`), and desktop (`>= 1100px`) with full iOS Safari / Apple WebKit compatibility.
- Produce a minimal static build (`dist/`) ready for zero-config Vercel deployment at `bilik.atnan.my.id` with automatic HTTPS.

### Non-Goals
- No backend server, database, user authentication, or cloud photo gallery.
- No AI background removal or automatic red-curtain replacement.
- No freehand brush drawing layers, payment flow, or physical printer driver integration.
- No filler marketing sections (no testimonials, usage stats, pricing tiers, or generic FAQ).

### Anti-Goals
- Stretched or distorted faces from aspect-ratio mismatch (every slot uses center-crop cover math).
- Blurry downloads (export always renders at full 300 DPI print pixel dimensions).
- Orphaned camera streams keeping the hardware camera indicator light on after leaving Step 2, switching to upload mode, or hiding the tab.
- Broken iOS Safari video playback (must set `playsinline`, `muted`, `autoplay`), Safari `ctx.filter` discrepancies (must use deterministic `ImageData` pixel filters), or mobile bottom bars obscured by Safari chrome / Home Indicator (must use `100dvh` + `env(safe-area-inset-bottom)`).
- Wireframe-like monochrome boxes or generic AI-slop aesthetics.

## 3. Constraints

- **100% Client-Side Privacy:** All camera frames, uploaded files, filters, and PNG exports stay in browser memory. Zero network requests carry user images.
- **Apple WebKit & iOS Safari First-Class Support:**
  - `<video playsinline muted autoplay>` initialized directly inside user click handlers.
  - Primary export downloads PNG (`<a download>`); secondary action uses `navigator.share({ files: [pngFile] })` on supporting mobile browsers (opens native iOS Share Sheet with direct "Save Image" to Photos) and falls back cleanly to Clipboard PNG copy (`navigator.clipboard.write`) on desktop.
  - Pixel-level `ImageData` photo filters + Canvas radial gradient vignette so output is identical on iOS Safari, macOS Safari, Chrome, and Firefox.
  - Clean `ImageBitmap.close()` and `URL.revokeObjectURL()` cleanup on slot retake/reset to keep iOS Canvas memory well under limits.
- **Zero Runtime Dependencies:** Dev toolchain uses Vite + TypeScript + Vitest only. Zero runtime frameworks or heavy packages.
- **Accessibility & Responsiveness:** WCAG AA contrast (`>= 4.5:1` normal text, `>= 3:1` large text & UI boundaries), visible `:focus-visible` indicator, full keyboard operability (`Tab`, `Enter`, `Space`, `Escape`), `cursor: pointer` on enabled controls, `prefers-reduced-motion: reduce` support, and `>= 44 x 44 px` touch targets with zero horizontal overflow.

## 4. Approaches Considered

| Approach | Summary | Trade-offs | Decision |
|---|---|---|---|
| **1. Vite + Vanilla TypeScript + HTML5 Canvas 2D** | Modular TS state machine, declarative layout & 8-template Canvas 2D renderer, CSS token stylesheet. Static `dist/` output for Vercel. | Tiny bundle, fast on mobile Safari, zero runtime dependencies, clean `MediaStream` / `Canvas` lifecycle without React StrictMode double-mount issues, trivial unit testing. | **Selected** (recommended by assistant; user confirmed Vercel hosting). |
| **2. Vite + React + TypeScript + HTML5 Canvas 2D** | Same Canvas renderer and Vercel deploy, React UI layer. | Helpful only if scaling to a complex multi-page app later; unnecessary bundle/hook overhead for 3 focused views. | Not selected. |
| **3. Server-side image processing** | Upload photos to backend API for rendering. | Slower, hosting cost, sacrifices photo privacy with zero visual advantage. | Dropped. |

## 5. Visual Design System (Approved V3 iOS Retro Moderen)

- **Design Read:** Reading this as a personal browser photobooth web app (`bilik.atnan.my.id`) for iOS and desktop browsers, combining iOS optical craft (ceramic surfaces, continuous squircle corners, soft layered ambient depth, Pro Camera darkroom, Apple Photos inspector) with retro photobox print character, dial **ENERGY 2 / RHYTHM 2 / MOTION 2**.
- **Color Palette (verified via `contrast-check.py`):**
  - Light Canvas (Step 1 & Step 3): `#F4F3EF` (warm alabaster) with `#E9E7E1` print stage mat
  - Elevated Ceramic Surface: `#FFFFFF` (subtle hairline `rgba(0,0,0,0.06)`, soft ambient shadow `0 12px 32px rgba(0,0,0,0.06)`)
  - Subtle Chip / Input Well: `#F2F1ED` / Segmented Track `#E6E5E0`
  - Light Text Primary: `#1D1D1F` (`15.02:1` vs `#F3F2EE`) / Secondary `#5E5E63` (`5.76:1` vs `#F3F2EE`, `6.45:1` vs `#FFFFFF`)
  - Single Deliberate Accent (Photobox Crimson): `#C92A2A` (`5.46:1` with `#FFFFFF`) on primary CTAs, active card ring/check, shutter disc, and active switch track.
  - Dark Pro Camera Viewport (Step 2 full viewport on both Desktop and Mobile): `#0A0A0C` obsidian base, `#141416` stage card, `#1C1C1E` / `#2C2C2E` control pills (`1px solid rgba(255,255,255,0.10)`), `#F5F5F7` primary text (`18.17:1`), `#AEAEB2` secondary text (`7.69:1`), `#F5C451` warm camera focus/timer accent (`10.45:1` on `#1C1C1E`).
- **Typography:**
  - UI & Controls: `Inter` (loaded via Google Fonts, system `-apple-system, BlinkMacSystemFont` fallback for instant iOS native crispness)
  - Brand Wordmark (`Bilik`): `Playfair Display` Bold
  - Printout Canvas Fonts: `Great Vibes` (calligraphic polka/pinstripe templates), `Playfair Display` (editorial/postcard/gallery/film templates), and `IBM Plex Mono` (film codes `01A-08A`, date stamps `DD.MM.YY`), awaited via `document.fonts.ready` prior to Canvas rendering.
- **Glass & Shadow Discipline:**
  - Translucent backdrop blur capped strictly to 2 functional overlays (R-10): floating camera HUD pill over live video and mobile floating bottom dock.
  - Continuous rounded radii (`24-28px` cards/sheets, `14-16px` buttons/thumbnails, `4-5px` crisp cut photo prints, `9999px` pills & circular shutter).

## 6. Functional & Behavioral Specification

### 6.1 Layouts and Exact Print Geometry (300 DPI)
Every slot applies center-crop cover scaling (`Math.max(dstW/srcW, dstH/srcH)`).

1. **`double-8`** (`1200 x 1800 px`, `slotCount: 8`, `slotAspect: 4/3`, `isDoubleStrip: true`, `duplicateHalf: false`):
   - Left column (`x = 0..600`): slots `0` (`60, 56`), `1` (`60, 448`), title band (`0, 808, 600, 184`), `2` (`60, 992`), `3` (`60, 1384`); each slot `480 x 360`.
   - Right column (`x = 600..1200`): slots `4, 5, 6, 7` at `x = 660` with identical `y` coordinates and right title band (`600, 808, 600, 184`).
2. **`double-4-twin`** (`1200 x 1800 px`, `slotCount: 4`, `slotAspect: 4/3`, `isDoubleStrip: true`, `duplicateHalf: true`):
   - Same geometry as `double-8`; slots `0..3` render on both left and right strips.
3. **`single-4`** (`600 x 1800 px`, `slotCount: 4`, `slotAspect: 4/3`, `isDoubleStrip: false`):
   - Slots `0..3` (`60, y, 480, 360`) at `y = 56, 444, 832, 1220`. Bottom title band (`0, 1580, 600, 220`).
4. **`single-3`** (`600 x 1800 px`, `slotCount: 3`, `slotAspect: 480/450`, `isDoubleStrip: false`):
   - Slots `0..2` (`60, y, 480, 450`) at `y = 64, 546, 1028`. Bottom title band (`0, 1478, 600, 322`).
5. **`grid-2x2`** (`1200 x 1800 px`, `slotCount: 4`, `slotAspect: 520/650`, `isDoubleStrip: false`):
   - Slots `0..3` (`520 x 650`) at `(64, 64)`, `(616, 64)`, `(64, 746)`, `(616, 746)`. Bottom title band (`0, 1396, 1200, 404`).

### 6.2 Eight Frame Templates (Canvas 2D Procedural Rendering)
1. **`box-polka` (`Box Polka`):** Left `#BDD6E6` / ink `#4A3128`; right inverted `#4A3128` / ink `#BDD6E6`. Margin-aligned polka dots along outer/center edges + 2 dots flanking `Great Vibes` title text (safe zone cleared around text).
2. **`marun-polka` (`Marun Polka`):** Left `#F3E9D8` / ink `#8C232A`; right inverted `#8C232A` / ink `#F3E9D8`. Same polka-dot margin & title-flank geometry.
3. **`film-35mm` (`Roll Film 35mm`):** Deep darkroom `#161413` background, rounded rectangular 35mm sprocket perforations (`#2E2A27`) down both vertical edges of every strip, subtle amber frame markers (`01A`..`08A` in `#E8B949`) above each photo slot, `Playfair Display` title in `#E8B949`, `35MM / DD.MM.YY` subtitle in `#B8A99A`.
4. **`checker-retro` (`Catur Retro`):** Alternating checkerboard trim along left & right vertical edges of each strip (left strip `#F7F1E3` base with `#261D19` checks; right strip on double layouts `#261D19` base with `#E8B949` brass checks), crisp white `4px` photo borders, contrasting rounded title plaque (`#261D19` / `#E8B949`) in `Playfair Display` italic.
5. **`garis-studio` (`Garis Studio`):** Warm cream `#F6EFE2` with vertical terracotta pinstripes (`#E4C5B8`), crisp white `6px` photo mats, and a clean cream bordered title ribbon (`#B84A39` hairline) holding `Great Vibes` `#8C2D20` title.
6. **`kartu-pos` (`Kartu Pos`):** Archival cream `#F5EEDF` with double inset hairline postal border (`#7D6B5D` & `#B8A798`) around each strip, crisp white photo borders, `Playfair Display` italic `#2C221D` title, and crimson stamp box (`#8C232A`) framing the date.
7. **`zine-editorial` (`Zine Editorial`):** Off-white newsprint `#EFECE5`, crisp `4px` `#141414` solid photo borders, heavy top (`4px`) and thin bottom (`2px`) horizontal editorial masthead rules bracketing uppercase `Playfair Display` title + `EDISI DD.MM.YY`.
8. **`minimal-galeri` (`Minimalis Galeri`):** Pure warm gallery white `#FAF9F6`, zero motif clutter, clean `Playfair Display` `#1D1D1F` title + `#6E6E73` date.

- **Double-strip center cut guide:** On same-background double-strip templates (`film-35mm`, `garis-studio`, `kartu-pos`, `zine-editorial`, `minimal-galeri`), draw a subtle dashed vertical cut guide at `x = 600` so users printing on 4R paper can neatly cut the two strips apart.
- **Title & Date:** Default title `Bilik Foto` (editable, max 28 chars, auto-shrunk if wider than band safe width). Date stamp toggle defaults ON (`DD.MM.YY`).

### 6.3 Four Pixel-Level Photo Filters
Applied per cropped slot via `ImageData` + radial vignette overlay, AND also used to render the 4 live filter preview thumbnails in Step 3 using the user's own first captured photo!
1. `original`: No adjustment.
2. `flash` (Default): Brightness `+8%`, contrast `1.14`, saturation `1.06`, soft corner vignette (`rgba(15, 8, 6, 0.26)`).
3. `warm`: Warm tint (`R +10, G +3, B -10`), lifted shadows `+10`, contrast `1.05`, light vignette (`rgba(28, 18, 10, 0.22)`).
4. `bw`: Monochrome (`0.299R + 0.587G + 0.114B`), contrast `1.22`, subtle vignette (`rgba(0, 0, 0, 0.28)`).

### 6.4 Cute Vector Stickers & Custom Emoji Decorator (Step 3)
- **Step 3 Inspector Tabs:** Clean iOS segmented control inside the Step 3 inspector (`Bingkai` | `Filter` | `Stiker`) keeping the preview strip continuously visible on both Desktop and Mobile while editing.
- **Built-in Crisp Vector Shapes (12 procedural Canvas 2D shapes, 300 DPI crisp at any scale):**
  1. `bow` (Pita Coquette)
  2. `heart` (Hati)
  3. `flower` (Bunga Daisy)
  4. `cherry` (Ceri Retro)
  5. `butterfly` (Kupu-kupu)
  6. `crown` (Mahkota)
  7. `sparkle` (Bintang 4-Sisi)
  8. `star` (Bintang)
  9. `cloud` (Awan Lucu)
  10. `glasses` (Kacamata Retro)
  11. `stamp-xoxo` (Stempel `XOXO`)
  12. `stamp-bestie` (Stempel `BESTIE`)
- **Custom Emoji / Mini Text Sticker:** Single input field (`Tambah emoji atau kata singkat...`, max 12 chars) + `+ Tambah` button so users on iPhone/Android can insert any emoji from their own keyboard (e.g., ribbon, strawberry, bear, hearts) onto the strip.
- **Color Palette for Vector Shapes (6 curated cute/retro swatches):** Soft Pink `#F28BA8`, Cherry Red `#D93848`, Butter Yellow `#F2C14E`, Sky Blue `#8EC5E8`, Cream White `#FFFDF7`, Espresso Ink `#231A16`.
- **Direct Manipulation & Accessible Controls:**
  - Coordinates stored normalized (`nx: 0..1`, `ny: 0..1` relative to printout dimensions) so stickers map identically between responsive CSS preview and 300 DPI export canvas.
  - Drag smoothly on mouse and iOS touch via Pointer Events (`pointerdown` / `pointermove` / `pointerup`, `setPointerCapture`, `touch-action: none` on the interactive preview canvas during drag).
  - Clicking/tapping a sticker selects it (subtle dashed selection ring drawn on preview only, never exported to PNG) and reveals touch-friendly inspector controls: `Ukuran` slider (`0.45x` to `2.2x`), `Putar` slider (`-180°` to `180°`), vector color swatches, `Duplikat`, `Hapus` (`Delete`/`Backspace` shortcut on desktop), plus `Hapus Semua Stiker`.
  - On `double-4-twin` (`Double Strip 4 Kembar`), includes a clean toggle `Duplikat stiker ke 2 strip` (default ON) that automatically mirrors any sticker placed on one strip onto the matching coordinate of the twin strip.
  - Keyboard fallback (R-32): when a sticker is selected, Arrow keys nudge position (`Shift+Arrow` larger step) so full keyboard-only placement works without a mouse.

### 6.5 Navigation, Camera State Machine & Edge Cases
- **Step Navigation & Back Flow:**
  - Step 1 (`Pilih Layout`): Desktop shows segmented step bar (`1. Pilih Layout` active; `2.` / `3.` clickable when unlocked); selecting any of the 5 layouts updates the active card & bottom action bar (`Buka Kamera` -> Step 2 camera mode; `Unggah Saja` -> Step 2 upload mode). Note: on Step 1's hero & layout cards, render crisp procedural/sample demo strip canvases (never shipping private personal photos in the repo!).
  - Step 2 (`Bilik Kamera` — full dark `#0A0A0C` viewport on both desktop & mobile): Top-left `< Layout` pill returns cleanly to Step 1 **without wiping existing photos**; if user selects a layout with a different `slotCount`, preserve existing photos up to `Math.min(old, new)` slots.
  - Step 3 (`Bingkai & Unduh` — light `#F4F3EF` studio): Top-left `< Ambil Foto` pill returns to Step 2 with all photos intact; `Mulai Sesi Baru` clears all slots (revoking bitmaps) and returns to Step 1.
- **Mirror & Camera Flip Rules:**
  - `Mirror` defaults ON for front camera (`facingMode: 'user'`) and automatically switches OFF when toggling to rear camera (`facingMode: 'environment'`), while still letting the user override manually.
  - When `Mirror` is ON, horizontal flip (`scaleX(-1)`) is **applied to both the live `<video>` preview AND the captured slot image** (WYSIWYG selfie photobooth behavior).
- **Auto-Session, Timer & Pacing Rules:**
  - Timer options: `3 dtk` (default), `5 dtk`, `Langsung` (`0 dtk`).
  - `Mulai Sesi Otomatis`: captures all empty slots sequentially starting from the active slot and wrapping around to capture any earlier empty slots until all `N` slots are filled.
  - When `Timer` is `Langsung` (`0 dtk`), auto-session uses a `1.5s` pose countdown between consecutive shots (so it never burst-fires 8 frames in under 1 second), while `Jepret 1 Slot` fires immediately with `0s` delay.
  - After every shot: triggers a `220ms` white screen-flash overlay (disabled/reduced under `prefers-reduced-motion: reduce`), subtle Web Audio shutter beep (safely wrapped for iOS autoplay rules), and holds a `600ms` freeze preview of the captured photo before advancing to the next countdown.
  - During an active auto-session, the shutter button switches into a prominent `Batalkan Sesi` (`Escape` also cancels) control so users can stop cleanly mid-roll.
- **Upload & Per-Slot Controls:**
  - Multi-file upload (`<input type="file" multiple accept="image/*">` + drag-and-drop) fills empty slots in order, validates MIME/decode/size (`<= 20 MB`), and shows plain Indonesian feedback if extra files were skipped or any file failed to decode.
  - Clicking any filled slot highlights it with inline `Ulangi` (retake via camera), `Ganti` (upload replacement), and `Hapus` actions.
  - `Lanjut ke Bingkai` activates once all `N` slots are filled (`filledCount === slotCount`).
- **Stream Lifecycle:** Stops all `MediaStreamTrack`s immediately when leaving Step 2, switching to Upload mode, or on `pagehide` / `visibilitychange` (hidden).
- **UI States (R-27):** Explicit loading ("Menghubungkan kamera..."), empty slots ("Slot N"), and error states (permission denied, no camera, non-HTTPS context, invalid upload file) each naming cause and offering an immediate next action (e.g. one-click switch to `Unggah dari Galeri`).

### 6.6 Responsive Breakpoints
- **Mobile (`< 640px`):** Matches V3 Mobile iOS screens `04 / 05 / 06` (large title + stacked photo-filled cards + sticky bottom dock on Step 1; full-focus darkroom camera + option pills + horizontal squircle filmstrip + shutter on Step 2; floating 4R print above white bottom inspector sheet with segmented `Bingkai | Filter | Stiker` tabs and primary download CTA on Step 3). Safe-area bottom padding on every sticky dock.
- **Tablet / Small Laptop (`640px - 1099px`):** 2-column layout grid on Step 1; darkroom camera stacked cleanly above a 4-column thumbnail grid on Step 2; centered print preview above a 2-column inspector panel on Step 3.
- **Desktop (`>= 1100px`):** Matches V3 Desktop screens `01 / 02 / 03` inside a centered `max-width: 1400px` studio frame.

## 7. Left to the Builder

- Internal TypeScript module organization under `src/` (e.g. `layouts.ts`, `templates.ts`, `filters.ts`, `renderer.ts`, `camera.ts`, `media.ts`, `app.ts`, `styles/main.css`).
- Procedural demo sample artwork for Step 1's hero & layout card miniatures (crisp illustrated/abstract retro-portrait scenes rendered via Canvas so zero private user photos are committed to the repo).
- Web Audio API shutter click synthesis & subtle haptic feedback (`navigator.vibrate` where supported).
- Vitest unit tests (cover-crop geometry, all 5 layout slot bounds within canvas dimensions, all 8 template render paths without error, all 4 pixel filters, and slot state/wrap-around logic).
- Browser click-through verification across Desktop, Tablet, and Mobile viewports + production `npm run build` check before delivery.
