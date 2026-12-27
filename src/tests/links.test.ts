import { describe, expect, it } from 'vitest';
import { borderPoint, linkGeometry, relativeBox } from '../lib/links';
import { clampRect, planCapture } from '../lib/capture';
import { emptyData, sanitizeData } from '../lib/storage';
import { buildBackupFile, buildProjectFile } from '../lib/exporters';
import { parseProjectFile, parseBackupFile } from '../lib/importers';

const box = (x: number, y: number, w: number, h: number) => ({ x, y, w, h });

describe('arrow geometry', () => {
  it('leaves a sentence from the side that faces the other one', () => {
    const point = borderPoint(box(0, 0, 100, 40), { x: 300, y: 20 });
    expect(point.x).toBeCloseTo(100, 1);
    expect(point.y).toBeCloseTo(20, 1);
  });

  it('never starts on the exact middle of an edge, so it clears the drag grip', () => {
    const { path } = linkGeometry(box(0, 0, 200, 100), box(260, 0, 200, 100));
    const startY = Number(path.split(' ')[2]);
    expect(Math.abs(startY - 50)).toBeGreaterThan(10);
  });

  it('draws a curve and an arrowhead between two sentences', () => {
    const { path, head, mid } = linkGeometry(box(0, 0, 100, 40), box(0, 200, 100, 40));
    expect(path.startsWith('M ')).toBe(true);
    expect(path).toContain('Q');
    expect(head.split('L')).toHaveLength(3);
    expect(mid.y).toBeGreaterThan(40);
    expect(mid.y).toBeLessThan(200);
  });

  it('keeps the arrow inside the gap for side-by-side sentences', () => {
    const { mid } = linkGeometry(box(0, 0, 290, 67), box(340, 100, 300, 92));
    expect(mid.x).toBeGreaterThan(290);
    expect(mid.x).toBeLessThan(340);
  });

  it('measures a node against the canvas origin', () => {
    const origin = { left: 100, top: 50 } as DOMRect;
    const node = {
      getBoundingClientRect: () => ({ left: 130, top: 90, width: 40, height: 20 }) as DOMRect,
    } as unknown as HTMLElement;
    expect(relativeBox(node, origin)).toEqual({ x: 30, y: 40, w: 40, h: 20 });
  });
});

describe('capture plan', () => {
  it('keeps full quality for a normal canvas', () => {
    expect(planCapture(900, 600)).toEqual({ scale: 2, scaledDown: false });
  });

  it('scales a huge canvas down instead of failing', () => {
    const plan = planCapture(20000, 12000);
    expect(plan.scaledDown).toBe(true);
    expect(plan.scale).toBeLessThan(1);
    expect(20000 * plan.scale).toBeLessThanOrEqual(4096);
  });

  it('clamps a crop rectangle inside the image', () => {
    expect(clampRect({ x: -20, y: 10, w: 200, h: 200 }, 150, 150)).toEqual({ x: 0, y: 10, w: 150, h: 140 });
  });
});

describe('arrows in the data', () => {
  const base = () => {
    const data = emptyData();
    data.projects = [
      { id: 'p1', name: 'مشروع', description: '', color: 'cyan', icon: 'folder', layout: 'free', createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z', deletedAt: null, pinned: false },
    ];
    const sentence = (id: string) => ({
      id,
      projectId: 'p1',
      content: id,
      note: '',
      color: 'blue' as const,
      colorOverride: null,
      typeId: null,
      groupId: null,
      textColor: null,
      fontSize: 15,
      bold: false,
      italic: false,
      underline: false,
      strike: false,
      align: 'right' as const,
      ownLine: false,
      favorite: false,
      freeX: 0,
      freeY: 0,
      order: 0,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
      deletedAt: null,
    });
    data.sentences = [sentence('a'), sentence('b'), sentence('c')];
    data.links = [{ id: 'l1', projectId: 'p1', fromId: 'a', toId: 'b', createdAt: '2026-01-01T00:00:00.000Z' }];
    return data;
  };

  it('keeps arrows when the data is reloaded', () => {
    const data = base();
    const loaded = sanitizeData(JSON.parse(JSON.stringify(data)));
    expect(loaded.links).toHaveLength(1);
    expect(loaded.links[0]).toMatchObject({ fromId: 'a', toId: 'b' });
  });

  it('drops an arrow whose sentence is gone', () => {
    const data = base();
    data.sentences = data.sentences.filter((s) => s.id !== 'b');
    expect(sanitizeData(data).links).toHaveLength(0);
  });

  it('drops a sentence linked to itself', () => {
    const data = base();
    data.links = [{ id: 'l2', projectId: 'p1', fromId: 'a', toId: 'a', createdAt: '2026-01-01T00:00:00.000Z' }];
    expect(sanitizeData(data).links).toHaveLength(0);
  });

  it('carries arrows in the backup file and reads them back', () => {
    const raw = buildBackupFile(base());
    const result = parseBackupFile(raw);
    expect(result.ok).toBe(true);
    expect(result.data?.links).toHaveLength(1);
  });

  it('carries arrows in a single-project file', () => {
    const data = base();
    const raw = buildProjectFile(data.projects[0], data.sentences, data.groups, data.links);
    const result = parseProjectFile(raw);
    expect(result.ok).toBe(true);
    expect(result.links).toHaveLength(1);
  });
});
