import { describe, expect, it } from 'vitest';
import { mergeSentenceText, sortByOrder, splitText } from '../lib/text';
import { defaultFilters, searchAll } from '../lib/search';
import { emptyData } from '../lib/storage';
import type { AppData, Sentence } from '../types';

function buildLargeData(count: number): AppData {
  const data = emptyData();
  data.projects = Array.from({ length: 8 }, (_, index) => ({
    id: `p${index}`,
    name: `مشروع ${index}`,
    description: 'وصف المشروع',
    color: 'blue' as const,
    icon: 'folder',
    layout: 'flow' as const,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    deletedAt: null,
    pinned: false,
  }));
  data.sentences = Array.from({ length: count }, (_, index) => ({
    id: `s${index}`,
    projectId: `p${index % 8}`,
    content: `جملة رقم ${index} عن تطوير اللعبة والأداء`,
    note: index % 5 === 0 ? 'ملاحظة' : '',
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
    favorite: index % 7 === 0,
    freeX: null,
    freeY: null,
    order: index,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    deletedAt: null,
  })) as Sentence[];
  return data;
}

describe('performance with thousands of sentences', () => {
  it('sorts 5000 sentences quickly', () => {
    const rows = buildLargeData(5000).sentences;
    const start = performance.now();
    const sorted = sortByOrder(rows);
    const duration = performance.now() - start;
    expect(sorted).toHaveLength(5000);
    expect(duration).toBeLessThan(250);
  });

  it('searches 5000 sentences quickly', () => {
    const data = buildLargeData(5000);
    const start = performance.now();
    const hits = searchAll(data, 'تطوير اللعبة', defaultFilters);
    const duration = performance.now() - start;
    expect(hits.length).toBeGreaterThan(0);
    expect(duration).toBeLessThan(1500);
  });

  it('merges 2000 sentences quickly', () => {
    const rows = buildLargeData(2000).sentences;
    const start = performance.now();
    const text = mergeSentenceText(rows.map((s) => s.content), { separator: 'space', custom: '' });
    const duration = performance.now() - start;
    expect(text.length).toBeGreaterThan(1000);
    expect(duration).toBeLessThan(250);
  });

  it('splits a long paragraph quickly', () => {
    const text = 'جملة قصيرة. '.repeat(500);
    const start = performance.now();
    const parts = splitText(text, { mode: 'punctuation', custom: '', wordsPerPart: 5 });
    expect(parts.length).toBe(500);
    expect(performance.now() - start).toBeLessThan(250);
  });
});
