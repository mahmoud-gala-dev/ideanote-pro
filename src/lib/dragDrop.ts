export interface Point {
  x: number;
  y: number;
}

export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * Dropping in the middle of another sentence merges into it; dropping near its edges reorders.
 * The middle band is 60% of the tile, so the preview can show exactly what will happen.
 */
export function isMergeDrop(pointer: Point, rect: Rect, band = 0.3): boolean {
  if (rect.width <= 0 || rect.height <= 0) return false;
  const centerX = rect.left + rect.width / 2;
  const centerY = rect.top + rect.height / 2;
  return (
    Math.abs(pointer.x - centerX) <= rect.width * band && Math.abs(pointer.y - centerY) <= rect.height * band
  );
}

/** Splits pasted text into sentences: one per line, empty lines dropped. */
export function splitPastedLines(text: string): string[] {
  return text
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}
