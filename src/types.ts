export type LayoutId =
  | 'double-8'
  | 'double-4-twin'
  | 'single-4'
  | 'single-3'
  | 'grid-2x2'
  | 'grid-2x3';

export type TemplateId =
  | 'love-letter'
  | 'coquette-lace'
  | 'scrapbook-tape'
  | 'y2k-aura'
  | 'film-35mm'
  | 'bakery-ticket'
  | 'kiss-cherries'
  | 'comic-pop'
  | 'pressed-garden'
  | 'magazine-cover'
  | 'retro-os'
  | 'receipt-thermal'
  | 'arcade-neon'
  | 'denim-rivets'
  | 'diner-checker'
  | 'tarot-night';

export type FilterId = 'original' | 'flash' | 'warm' | 'bw';

export type StickerCategoryId = 'populer' | 'lucu' | 'gaya' | 'cinta' | 'pesta';

export type StepId = 'landing' | 'layout' | 'capture' | 'editor';
export type CaptureMode = 'camera' | 'upload';
export type EditorTab = 'frame' | 'crop' | 'filter' | 'sticker';
export type ExportFormat = 'png' | 'jpeg';
export type CameraTimerSeconds = 0 | 3 | 5;
export type CameraFacing = 'user' | 'environment';

export interface SlotRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly sourceIndex: number;
  readonly column: 0 | 1;
}

export interface TitleBand {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly column: 0 | 1;
}

export interface LayoutSpec {
  readonly id: LayoutId;
  readonly name: string;
  readonly shortLabel: string;
  readonly description: string;
  readonly sizeLabel: string;
  readonly slotCount: number;
  readonly canvasWidth: number;
  readonly canvasHeight: number;
  readonly slotAspect: number;
  readonly isDoubleStrip: boolean;
  readonly duplicateHalf: boolean;
  readonly slots: readonly SlotRect[];
  readonly titleBands: readonly TitleBand[];
  readonly featuredBadge?: string;
}

export interface TemplateSpec {
  readonly id: TemplateId;
  readonly name: string;
  readonly subtitle: string;
  readonly swatchPrimary: string;
  readonly swatchSecondary: string;
  readonly style:
    | 'love-letter'
    | 'coquette'
    | 'scrapbook'
    | 'y2k'
    | 'film'
    | 'bakery'
    | 'kiss'
    | 'comic'
    | 'garden'
    | 'magazine'
    | 'retro-os'
    | 'receipt'
    | 'disco'
    | 'denim'
    | 'checker'
    | 'tarot';
}

export interface FilterSpec {
  readonly id: FilterId;
  readonly name: string;
  readonly shortName: string;
  readonly description: string;
}

export interface DecodedImage {
  readonly source: CanvasImageSource;
  readonly width: number;
  readonly height: number;
  readonly previewUrl: string;
  readonly close: () => void;
}

export interface PhotoSlot {
  readonly id: string;
  readonly image: DecodedImage;
  /** Normalized crop pan offset in [-1, 1]; 0 keeps exact center crop. */
  readonly cropX?: number;
  readonly cropY?: number;
}

export interface StickerItem {
  readonly id: string;
  /** Emoji glyph(s) or short custom sticker text (max 12 codepoints). */
  readonly text: string;
  /** Normalized horizontal center in [0.04, 0.96] relative to canvas width. */
  readonly nx: number;
  /** Normalized vertical center in [0.04, 0.96] relative to canvas height. */
  readonly ny: number;
  readonly scale: number;
  readonly rotation: number;
}

export interface AppState {
  readonly step: StepId;
  readonly layoutId: LayoutId;
  readonly captureMode: CaptureMode;
  readonly editorTab: EditorTab;
  readonly slots: readonly (PhotoSlot | null)[];
  readonly activeSlotIndex: number;
  readonly timerSeconds: CameraTimerSeconds;
  readonly mirror: boolean;
  readonly facingMode: CameraFacing;
  readonly flashEnabled: boolean;
  readonly templateId: TemplateId;
  readonly filterId: FilterId;
  readonly title: string;
  readonly showDate: boolean;
  readonly showCutGuide: boolean;
  readonly exportFormat: ExportFormat;
  readonly stickers: readonly StickerItem[];
  readonly selectedStickerId: string | null;
  readonly mirrorStickersOnTwin: boolean;
}
