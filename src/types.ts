export type LayoutId =
  | 'double-8'
  | 'double-4-twin'
  | 'single-4'
  | 'single-3'
  | 'grid-2x2'
  | 'grid-2x3';

export type TemplateId =
  | 'box-polka'
  | 'marun-polka'
  | 'matcha-polka'
  | 'film-35mm'
  | 'checker-retro'
  | 'garis-studio'
  | 'kartu-pos'
  | 'zine-editorial'
  | 'minimal-galeri'
  | 'coquette-lace'
  | 'denim-stitch'
  | 'y2k-chrome'
  | 'sakura-petal'
  | 'kertas-koran'
  | 'polaroid-krem'
  | 'midnight-star';

export type FilterId = 'original' | 'flash' | 'warm' | 'bw';

export type StickerKind =
  | 'bow'
  | 'heart'
  | 'flower'
  | 'cherry'
  | 'butterfly'
  | 'crown'
  | 'sparkle'
  | 'star'
  | 'cloud'
  | 'glasses'
  | 'stamp-xoxo'
  | 'stamp-bestie'
  | 'custom-text';

export type StepId = 'landing' | 'layout' | 'capture' | 'editor';
export type CaptureMode = 'camera' | 'upload';
export type EditorTab = 'frame' | 'filter' | 'sticker';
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
    | 'polka'
    | 'film'
    | 'checker'
    | 'stripe'
    | 'postcard'
    | 'zine'
    | 'minimal'
    | 'coquette'
    | 'denim'
    | 'y2k'
    | 'sakura'
    | 'newspaper'
    | 'polaroid'
    | 'midnight';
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
}

export interface StickerItem {
  readonly id: string;
  readonly kind: StickerKind;
  /** Normalized horizontal center in [0.04, 0.96] relative to canvas width. */
  readonly nx: number;
  /** Normalized vertical center in [0.04, 0.96] relative to canvas height. */
  readonly ny: number;
  readonly scale: number;
  readonly rotation: number;
  readonly color: string;
  readonly customText?: string;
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
  readonly stickers: readonly StickerItem[];
  readonly selectedStickerId: string | null;
  readonly stickerColor: string;
  readonly mirrorStickersOnTwin: boolean;
}
