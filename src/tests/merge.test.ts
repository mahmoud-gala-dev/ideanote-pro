import { describe, expect, it } from 'vitest';
import { mergeRemoteData, type DataSliceLike } from '../lib/merge';
import { emptyData } from '../lib/storage';
import type { AppData, Project, Sentence, SentenceType } from '../types';

const iso = '2026-01-01T00:00:00.000Z';
const later = '2026-01-01T00:05:00.000Z';

const project: Project = {
  id: 'p1',
  name: 'مشروع',
  description: '',
  color: 'blue',
  icon: 'folder',
  layout: 'flow',
  createdAt: iso,
  updatedAt: iso,
  deletedAt: null,
  pinned: false,
};

const sentence = (over: Partial<Sentence> & Pick<Sentence, 'id'>): Sentence => ({
  projectId: 'p1',
  content: 'جملة',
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
  createdAt: iso,
  updatedAt: iso,
  deletedAt: null,
  ...over,
});

const sliceOf = (data: AppData): DataSliceLike => ({
  projects: data.projects,
  sentences: data.sentences,
  snippets: data.snippets,
  categories: data.categories,
  groups: data.groups,
  types: data.types,
  links: data.links,
});

const base = (): AppData => ({
  ...emptyData(),
  projects: [project],
  sentences: [
    sentence({ id: 's1', content: 'جملة أولى', order: 0 }),
    sentence({ id: 's2', content: 'جملة ثانية', order: 1 }),
  ],
});

const withSentences = (data: AppData, sentences: Sentence[]): AppData => ({ ...data, sentences });

describe('cross-tab merge', () => {
  it('takes the other tab change for untouched sentences and keeps this tab unsaved edit', () => {
    const saved = base();
    // this tab: s1 edited but not yet saved
    const local = withSentences(saved, [
      { ...saved.sentences[0], content: 'جملة أولى معدّلة هنا', updatedAt: later },
      saved.sentences[1],
    ]);
    // other tab: s2 edited and saved
    const incoming = withSentences(saved, [
      saved.sentences[0],
      { ...saved.sentences[1], content: 'جملة ثانية من التبويب الآخر', updatedAt: later },
    ]);

    const merged = mergeRemoteData(local, sliceOf(saved), incoming);
    const byId = new Map(merged.sentences.map((item) => [item.id, item.content]));

    expect(byId.get('s1')).toBe('جملة أولى معدّلة هنا');
    expect(byId.get('s2')).toBe('جملة ثانية من التبويب الآخر');
  });

  it('never overwrites the sentence being typed in this tab', () => {
    const saved = base();
    const local = saved; // nothing saved differently yet, the edit lives in the editor only
    const incoming = withSentences(saved, [
      { ...saved.sentences[0], content: 'نسخة التبويب الآخر', updatedAt: later },
      saved.sentences[1],
    ]);

    const merged = mergeRemoteData(local, sliceOf(saved), incoming, { editingId: 's1' });
    expect(merged.sentences.find((item) => item.id === 's1')?.content).toBe('جملة أولى');
  });

  it('adds sentences created in the other tab and keeps this tab new ones', () => {
    const saved = base();
    const local = withSentences(saved, [...saved.sentences, sentence({ id: 's3', content: 'جديدة هنا', order: 2 })]);
    const incoming = withSentences(saved, [...saved.sentences, sentence({ id: 's4', content: 'جديدة هناك', order: 2 })]);

    const merged = mergeRemoteData(local, sliceOf(saved), incoming);
    const ids = merged.sentences.map((item) => item.id).sort();
    expect(ids).toEqual(['s1', 's2', 's3', 's4']);
  });

  it('applies a delete from the other tab unless this tab edited that sentence', () => {
    const saved = base();
    const local = withSentences(saved, [
      { ...saved.sentences[0], content: 'معدّلة هنا', updatedAt: later },
      saved.sentences[1],
    ]);
    const incoming = withSentences(saved, [
      { ...saved.sentences[0], deletedAt: later, updatedAt: later },
      saved.sentences[1],
    ]);

    const merged = mergeRemoteData(local, sliceOf(saved), incoming);
    expect(merged.sentences.find((item) => item.id === 's1')?.deletedAt).toBeNull();

    const untouchedLocal = base();
    const merged2 = mergeRemoteData(untouchedLocal, sliceOf(saved), incoming);
    expect(merged2.sentences.find((item) => item.id === 's1')?.deletedAt).toBe(later);
  });

  it('merges sentence types without losing a local rename, and keeps this tab project open', () => {
    const saved = base();
    const newType: SentenceType = { id: 'type_quote', name: 'اقتباس', color: 'pink', createdAt: iso };
    const local = {
      ...saved,
      types: saved.types.map((type) => (type.id === 'type_idea' ? { ...type, name: 'فكرة معدّلة' } : type)),
      ui: { ...saved.ui, openProjectIds: ['p1'], activeProjectId: 'p1' },
    };
    const incoming: AppData = { ...saved, types: [...saved.types, newType] };

    const merged = mergeRemoteData(local, sliceOf(saved), incoming);
    expect(merged.types.find((type) => type.id === 'type_idea')?.name).toBe('فكرة معدّلة');
    expect(merged.types.some((type) => type.id === 'type_quote')).toBe(true);
    expect(merged.ui.activeProjectId).toBe('p1');
  });
});
