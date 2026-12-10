import { describe, expect, it } from 'vitest';
import { defaultFilters, filterSentences, matches, normalizeArabic, searchAll } from '../lib/search';
import type { AppData, Sentence, Snippet } from '../types';
import { emptyData } from '../lib/storage';

const sentence = (over: Partial<Sentence>): Sentence => ({
  id: 's1',
  projectId: 'p1',
  content: '',
  note: '',
  color: 'blue',
  colorOverride: null,
  typeId: null,
  groupId: null,
  textColor: null,
  fontSize: 15,
  bold: false,
  italic: false,
  underline: false,
  strike: false,
  align: 'right',
  ownLine: false,
  favorite: false,
  freeX: null,
  freeY: null,
  order: 0,
  createdAt: '2026-03-01T10:00:00.000Z',
  updatedAt: '2026-03-01T10:00:00.000Z',
  deletedAt: null,
  ...over,
});

const snippet = (over: Partial<Snippet>): Snippet => ({
  id: 'sn1',
  title: '',
  content: '',
  color: 'green',
  categoryId: null,
  tags: [],
  createdAt: '2026-03-02T10:00:00.000Z',
  updatedAt: '2026-03-02T10:00:00.000Z',
  deletedAt: null,
  ...over,
});

function buildData(): AppData {
  return {
    ...emptyData(),
    projects: [
      {
        id: 'p1',
        name: 'تطوير اللعبة',
        description: 'أفكار الميكانيكا',
        color: 'blue',
        icon: 'gamepad',
        layout: 'flow',
        createdAt: '2026-03-01T09:00:00.000Z',
        updatedAt: '2026-03-05T09:00:00.000Z',
        deletedAt: null,
        pinned: false,
      },
      {
        id: 'p2',
        name: 'مقال تقني',
        description: '',
        color: 'green',
        icon: 'code',
        layout: 'flow',
        createdAt: '2026-02-01T09:00:00.000Z',
        updatedAt: '2026-02-02T09:00:00.000Z',
        deletedAt: null,
        pinned: false,
      },
    ],
    sentences: [
      sentence({ id: 's1', content: 'محرك اللعبة لازم يكون خفيف', favorite: true, color: 'blue' }),
      sentence({ id: 's2', projectId: 'p2', content: 'الـ WebGL أسرع في الرسم', color: 'green', note: 'مرجع' }),
      sentence({ id: 's3', content: 'جملة محذوفة', deletedAt: '2026-03-03T00:00:00.000Z' }),
    ],
    snippets: [
      snippet({ id: 'sn1', title: 'نصائح لبرمجة أفضل', content: 'اكتب كود بسيط', tags: ['أفكار'], categoryId: 'c1' }),
      snippet({ id: 'sn2', title: 'عن التسويق', content: 'ابدأ بالجمهور', tags: ['تسويق'] }),
    ],
    categories: [{ id: 'c1', name: 'نصائح', color: 'cyan' }],
  };
}

describe('arabic normalisation', () => {
  it('strips diacritics and unifies letters', () => {
    expect(normalizeArabic('مُحَمَّد')).toBe('محمد');
    expect(normalizeArabic('أحمد')).toBe('احمد');
    expect(normalizeArabic('مدرسة')).toBe('مدرسه');
  });
  it('matches loosely written arabic', () => {
    expect(matches('إدارة المشاريع', 'ادارة')).toBe(true);
    expect(matches('WebGL rendering', 'webgl')).toBe(true);
    expect(matches('نص', 'كلمة تانية')).toBe(false);
  });
});

describe('searchAll', () => {
  it('finds projects, sentences and snippets by text', () => {
    const hits = searchAll(buildData(), 'اللعبة', defaultFilters);
    const types = hits.map((hit) => hit.type);
    expect(types).toContain('project');
    expect(types).toContain('sentence');
  });
  it('searches snippet tags and category names', () => {
    const data = buildData();
    expect(searchAll(data, 'تسويق', defaultFilters).some((hit) => hit.type === 'snippet')).toBe(true);
    expect(searchAll(data, 'نصائح', defaultFilters).some((hit) => hit.type === 'snippet')).toBe(true);
  });
  it('never returns deleted sentences', () => {
    expect(searchAll(buildData(), 'محذوفة', defaultFilters)).toHaveLength(0);
  });
  it('filters by project', () => {
    const hits = searchAll(buildData(), '', { ...defaultFilters, projectId: 'p2' });
    expect(hits.every((hit) => hit.projectId === 'p2')).toBe(true);
  });
  it('filters by colour and favourites', () => {
    const data = buildData();
    expect(searchAll(data, '', { ...defaultFilters, color: 'green' }).every((hit) => hit.color === 'green')).toBe(true);
    const favorites = searchAll(data, '', { ...defaultFilters, favoriteOnly: true });
    expect(favorites).toHaveLength(1);
    expect(favorites[0].type).toBe('sentence');
  });
  it('filters by kind', () => {
    expect(searchAll(buildData(), '', { ...defaultFilters, kind: 'snippets' }).every((hit) => hit.type === 'snippet')).toBe(
      true,
    );
  });
  it('filters by date range', () => {
    const hits = searchAll(buildData(), '', { ...defaultFilters, from: '2026-03-02', to: '2026-03-03' });
    expect(hits.some((hit) => hit.type === 'snippet')).toBe(true);
    expect(hits.some((hit) => hit.type === 'project')).toBe(false);
  });
  it('orders newest first', () => {
    const times = searchAll(buildData(), '', defaultFilters).map((hit) => new Date(hit.at).getTime());
    expect([...times].sort((a, b) => b - a)).toEqual(times);
  });
});

describe('filterSentences', () => {
  it('searches notes as well as content', () => {
    expect(filterSentences(buildData(), defaultFilters, 'مرجع').map((s) => s.id)).toEqual(['s2']);
  });
  it('returns everything for an empty query', () => {
    expect(filterSentences(buildData(), defaultFilters, '')).toHaveLength(2);
  });
});
