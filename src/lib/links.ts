/**
 * Geometry for the arrows that connect one sentence to another.
 *
 * The math is kept apart from React so it can be tested directly: given the two rectangles of
 * the sentences on the canvas, it returns the curve, the arrowhead and the point where the
 * little delete button sits.
 */

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Point {
  x: number;
  y: number;
}

export interface LinkGeometry {
  /** SVG path for the curve itself. */
  path: string;
  /** SVG path for the solid arrowhead at the target end. */
  head: string;
  /** Middle of the curve: where the delete button hangs. */
  mid: Point;
}

/** How far the line stands off the sentence it starts from or points at. */
export const LINK_GAP = 6;
const HEAD_LENGTH = 11;
const HEAD_WIDTH = 8;

const center = (box: Box): Point => ({ x: box.x + box.w / 2, y: box.y + box.h / 2 });

const round = (value: number): number => Math.round(value * 100) / 100;

/** How far from the middle of an edge an arrow leaves, so it clears drag handles and siblings. */
export const EDGE_OFFSET = 20;

/** Where the straight line from the centre of `box` towards `target` leaves the rectangle. */
export function borderPoint(box: Box, target: Point): Point {
  const c = center(box);
  const dx = target.x - c.x;
  const dy = target.y - c.y;
  if (Math.abs(dx) < 0.001 && Math.abs(dy) < 0.001) return c;
  const halfW = Math.max(1, box.w / 2);
  const halfH = Math.max(1, box.h / 2);
  const scaleX = Math.abs(dx) < 0.001 ? Number.POSITIVE_INFINITY : halfW / Math.abs(dx);
  const scaleY = Math.abs(dy) < 0.001 ? Number.POSITIVE_INFINITY : halfH / Math.abs(dy);
  const scale = Math.min(scaleX, scaleY);
  return { x: c.x + dx * scale, y: c.y + dy * scale };
}

/** Slides a border point along its edge so arrows do not sit under the drag grip. */
function alongEdge(box: Box, point: Point, toward: Point): Point {
  const onVerticalEdge = Math.abs(point.x - box.x) < 0.5 || Math.abs(point.x - (box.x + box.w)) < 0.5;
  const half = onVerticalEdge ? box.h / 2 : box.w / 2;
  const offset = Math.min(EDGE_OFFSET, Math.max(0, half - 12));
  const direction = (onVerticalEdge ? toward.y - (box.y + box.h / 2) : toward.x - (box.x + box.w / 2)) >= 0 ? 1 : -1;
  return onVerticalEdge
    ? { x: point.x, y: point.y + offset * direction }
    : { x: point.x + offset * direction, y: point.y };
}

export function linkGeometry(from: Box, to: Box, bow = 0.18): LinkGeometry {
  const fromCenter = center(from);
  const toCenter = center(to);
  const start = alongEdge(from, borderPoint(from, toCenter), toCenter);
  const end = alongEdge(to, borderPoint(to, fromCenter), fromCenter);

  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const distance = Math.hypot(dx, dy);
  const ux = distance < 0.001 ? 1 : dx / distance;
  const uy = distance < 0.001 ? 0 : dy / distance;

  // Stand the ends off the sentence borders so the arrow never touches the text.
  const startPoint = { x: start.x + ux * LINK_GAP, y: start.y + uy * LINK_GAP };
  const endPoint = { x: end.x - ux * LINK_GAP, y: end.y - uy * LINK_GAP };

  // A gentle bow keeps two arrows between the same pair of sentences from stacking up.
  const bend = Math.min(70, Math.max(0, distance * bow));
  const control = {
    x: (startPoint.x + endPoint.x) / 2 - uy * bend,
    y: (startPoint.y + endPoint.y) / 2 + ux * bend,
  };

  const tangent = { x: endPoint.x - control.x, y: endPoint.y - control.y };
  const tangentLength = Math.hypot(tangent.x, tangent.y) || 1;
  const tx = tangent.x / tangentLength;
  const ty = tangent.y / tangentLength;
  const base = { x: endPoint.x - tx * HEAD_LENGTH, y: endPoint.y - ty * HEAD_LENGTH };
  const left = { x: base.x - ty * (HEAD_WIDTH / 2), y: base.y + tx * (HEAD_WIDTH / 2) };
  const right = { x: base.x + ty * (HEAD_WIDTH / 2), y: base.y - tx * (HEAD_WIDTH / 2) };

  const mid = {
    x: (startPoint.x + 2 * control.x + endPoint.x) / 4,
    y: (startPoint.y + 2 * control.y + endPoint.y) / 4,
  };

  return {
    path: `M ${round(startPoint.x)} ${round(startPoint.y)} Q ${round(control.x)} ${round(control.y)} ${round(endPoint.x)} ${round(endPoint.y)}`,
    head: `M ${round(endPoint.x)} ${round(endPoint.y)} L ${round(left.x)} ${round(left.y)} L ${round(right.x)} ${round(right.y)} Z`,
    mid,
  };
}

/** Rect of a DOM node in the canvas coordinate space. */
export function relativeBox(node: HTMLElement, origin: DOMRect): Box {
  const rect = node.getBoundingClientRect();
  return {
    x: rect.left - origin.left,
    y: rect.top - origin.top,
    w: rect.width,
    h: rect.height,
  };
}
