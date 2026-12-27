import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { MutableRefObject } from 'react';
import { X } from 'lucide-react';
import type { SentenceLink } from '../types';
import { borderPoint, linkGeometry, relativeBox } from '../lib/links';
import type { LinkGeometry } from '../lib/links';

export interface LinkDraft {
  /** Sentence the arrow is being pulled from. */
  from: string;
  /** Pointer position in client coordinates. */
  x: number;
  y: number;
}

interface Props {
  links: SentenceLink[];
  /** The canvas element the arrows live inside; its box is the coordinate origin. */
  stageRef: MutableRefObject<HTMLElement | null>;
  /** Live DOM nodes of the sentences, keyed by sentence id. */
  nodesRef: MutableRefObject<Map<string, HTMLElement>>;
  /** Bumped whenever something that can move a sentence changes (layout, drag, edit). */
  version: number;
  dragging: boolean;
  selectedId: string | null;
  colorFor: (sentenceId: string) => string;
  onSelect: (id: string | null) => void;
  onDelete: (id: string) => void;
  onMenu: (event: React.MouseEvent, link: SentenceLink) => void;
  draft: LinkDraft | null;
}

interface Item {
  link: SentenceLink;
  geo: LinkGeometry;
  color: string;
}

export function LinkLayer({
  links,
  stageRef,
  nodesRef,
  version,
  dragging,
  selectedId,
  colorFor,
  onSelect,
  onDelete,
  onMenu,
  draft,
}: Props) {
  const [items, setItems] = useState<Item[]>([]);
  const frame = useRef<number | null>(null);

  const measure = useCallback(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const origin = stage.getBoundingClientRect();
    const nodes = nodesRef.current;
    const next: Item[] = [];
    for (const link of links) {
      const fromNode = nodes.get(link.fromId);
      const toNode = nodes.get(link.toId);
      if (!fromNode || !toNode) continue;
      const geo = linkGeometry(relativeBox(fromNode, origin), relativeBox(toNode, origin));
      next.push({ link, geo, color: colorFor(link.fromId) });
    }
    setItems((previous) => (sameItems(previous, next) ? previous : next));
  }, [links, colorFor, nodesRef, stageRef]);

  // Measure after every render that can move a sentence: new arrows, a different layout, an edit.
  useLayoutEffect(() => {
    measure();
  }, [measure, version]);

  useEffect(() => {
    const onResize = () => measure();
    window.addEventListener('resize', onResize);
    const observer = new ResizeObserver(onResize);
    if (stageRef.current) observer.observe(stageRef.current);
    nodesRef.current.forEach((node) => observer.observe(node));
    // Web fonts land after first paint and change every tile's size.
    document.fonts?.ready.then(() => measure()).catch(() => undefined);
    return () => {
      window.removeEventListener('resize', onResize);
      observer.disconnect();
    };
  }, [measure, version, stageRef, nodesRef]);

  // While a sentence is being dragged it moves by transform, which no observer reports.
  useEffect(() => {
    if (!dragging) return;
    const tick = () => {
      measure();
      frame.current = window.requestAnimationFrame(tick);
    };
    frame.current = window.requestAnimationFrame(tick);
    return () => {
      if (frame.current !== null) window.cancelAnimationFrame(frame.current);
      frame.current = null;
    };
  }, [dragging, measure]);

  const draftPath = useMemo(() => {
    if (!draft) return null;
    const stage = stageRef.current;
    const node = nodesRef.current.get(draft.from);
    if (!stage || !node) return null;
    const origin = stage.getBoundingClientRect();
    const box = relativeBox(node, origin);
    const target = { x: draft.x - origin.left, y: draft.y - origin.top };
    const start = borderPoint(box, target);
    return `M ${Math.round(start.x)} ${Math.round(start.y)} L ${Math.round(target.x)} ${Math.round(target.y)}`;
  }, [draft, nodesRef, stageRef, version]);

  const selected = items.find((item) => item.link.id === selectedId) ?? null;

  return (
    <>
      <svg className="link-layer" aria-hidden={items.length === 0 && !draftPath}>
        {items.map(({ link, geo, color }) => {
          const isSelected = link.id === selectedId;
          return (
            <g key={link.id} className={`link${isSelected ? ' selected' : ''}`} style={{ '--link-color': color } as React.CSSProperties}>
              <path
                className="link-hit"
                d={geo.path}
                onPointerDown={(event) => {
                  event.stopPropagation();
                  onSelect(link.id);
                }}
                onContextMenu={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  onMenu(event, link);
                }}
              />
              <path className="link-line" d={geo.path} style={{ stroke: color }} />
              <path className="link-head" d={geo.head} style={{ fill: color }} />
            </g>
          );
        })}
        {draftPath ? <path className="link-draft" d={draftPath} /> : null}
      </svg>
      {selected ? (
        <button
          type="button"
          className="link-delete"
          style={{ left: selected.geo.mid.x, top: selected.geo.mid.y }}
          title="حذف السهم"
          aria-label="حذف السهم"
          onPointerDown={(event) => event.stopPropagation()}
          onClick={() => {
            onDelete(selected.link.id);
            onSelect(null);
          }}
        >
          <X size={11} />
        </button>
      ) : null}
    </>
  );
}

function sameItems(a: Item[], b: Item[]): boolean {
  if (a.length !== b.length) return false;
  for (let index = 0; index < a.length; index += 1) {
    const left = a[index];
    const right = b[index];
    if (!left || !right) return false;
    if (left.link !== right.link || left.color !== right.color) return false;
    if (left.geo.path !== right.geo.path || left.geo.head !== right.geo.head) return false;
  }
  return true;
}
