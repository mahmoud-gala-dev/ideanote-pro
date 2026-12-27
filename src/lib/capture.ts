import { toPng } from 'html-to-image';

/**
 * Turning the canvas into a PNG.
 *
 * The canvas is rendered by the browser itself (html-to-image clones the DOM into an SVG
 * foreignObject), so the picture is exactly what is on screen: sentence colours, arrows and
 * background. Only the canvas element is captured, never the toolbars around it.
 */

export interface CapturePlan {
  /** Multiplier from CSS pixels to image pixels. */
  scale: number;
  /** True when the workspace was too large to capture at full quality. */
  scaledDown: boolean;
}

/** Largest side and total pixel count we will hand to a browser canvas. */
export const MAX_SIDE = 4096;
export const MAX_PIXELS = 24_000_000;

export function planCapture(width: number, height: number, preferred = 2): CapturePlan {
  const safeWidth = Math.max(1, Math.round(width));
  const safeHeight = Math.max(1, Math.round(height));
  const bySide = MAX_SIDE / Math.max(safeWidth, safeHeight);
  const byPixels = Math.sqrt(MAX_PIXELS / (safeWidth * safeHeight));
  const scale = Math.max(0.1, Math.min(preferred, bySide, byPixels));
  const rounded = Math.round(scale * 100) / 100;
  return { scale: rounded, scaledDown: rounded < preferred - 0.001 };
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Keeps a crop rectangle inside the image it is taken from. */
export function clampRect(rect: Rect, width: number, height: number): Rect {
  const x = Math.min(Math.max(0, rect.x), Math.max(0, width));
  const y = Math.min(Math.max(0, rect.y), Math.max(0, height));
  return {
    x,
    y,
    w: Math.max(1, Math.min(rect.w, width - x)),
    h: Math.max(1, Math.min(rect.h, height - y)),
  };
}

export interface CaptureRequest {
  node: HTMLElement;
  background: string;
  preferredScale?: number;
  /** Nodes to leave out of the picture, such as drag handles. */
  skipClassNames?: string[];
}

export interface CaptureResult {
  dataUrl: string;
  width: number;
  height: number;
  scale: number;
  scaledDown: boolean;
}

export async function captureNode({
  node,
  background,
  preferredScale = 2,
  skipClassNames = [],
}: CaptureRequest): Promise<CaptureResult> {
  const width = node.offsetWidth;
  const height = node.offsetHeight;
  if (!width || !height) throw new Error('المساحة فاضية — مفيش حاجة تتصور');
  const plan = planCapture(width, height, preferredScale);
  const skip = new Set(skipClassNames);
  const dataUrl = await toPng(node, {
    backgroundColor: background,
    width,
    height,
    pixelRatio: plan.scale,
    // The hand tool may have moved the canvas; the picture is always taken un-moved.
    style: { transform: 'none', margin: '0' },
    // The web font comes from Google Fonts, which a picture cannot read across origins; the
    // browser's own Arabic font is used instead of failing the whole capture.
    fontEmbedCSS: '',
    filter: (child) => {
      if (!(child instanceof HTMLElement)) return true;
      for (const name of skip) {
        if (child.classList.contains(name)) return false;
      }
      return true;
    },
  });
  return { dataUrl, width, height, scale: plan.scale, scaledDown: plan.scaledDown };
}

/** Cuts the visible part out of a full-canvas picture. */
export async function cropToDataUrl(
  dataUrl: string,
  rect: Rect,
  scale: number,
  background: string,
): Promise<{ dataUrl: string; width: number; height: number }> {
  const image = await loadImage(dataUrl);
  const box = clampRect(
    { x: rect.x * scale, y: rect.y * scale, w: rect.w * scale, h: rect.h * scale },
    image.naturalWidth,
    image.naturalHeight,
  );
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(box.w));
  canvas.height = Math.max(1, Math.round(box.h));
  const context = canvas.getContext('2d');
  if (!context) throw new Error('المتصفح مش قادر يجهّز الصورة');
  context.fillStyle = background;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, box.x, box.y, box.w, box.h, 0, 0, canvas.width, canvas.height);
  return { dataUrl: canvas.toDataURL('image/png'), width: canvas.width, height: canvas.height };
}

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('تعذّر تحويل المساحة لصورة'));
    image.src = src;
  });
}

export function dataUrlToBlob(dataUrl: string): Blob {
  const [head, body] = dataUrl.split(',');
  const mime = /data:([^;]+)/.exec(head ?? '')?.[1] ?? 'image/png';
  const binary = atob(body ?? '');
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return new Blob([bytes], { type: mime });
}

export function downloadDataUrl(filename: string, dataUrl: string): void {
  const anchor = document.createElement('a');
  anchor.href = dataUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
}

/** Phone share sheet when the browser offers it; false means "no share sheet here". */
export async function shareImage(blob: Blob, filename: string, title: string): Promise<boolean> {
  const nav = navigator as Navigator & {
    canShare?: (data?: ShareData) => boolean;
    share?: (data: ShareData) => Promise<void>;
  };
  if (!nav.share || !nav.canShare) return false;
  const file = new File([blob], filename, { type: blob.type });
  if (!nav.canShare({ files: [file] })) return false;
  await nav.share({ files: [file], title });
  return true;
}
