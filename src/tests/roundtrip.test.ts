import { describe, expect, it } from 'vitest';
import { createMemoryStorage, createRepository, emptyData } from '../lib/storage';
import { toAppData, useApp } from '../store/store';
import type { AppData, Project, Sentence, SentenceGroup } from '../types';

const iso = '2026-01-01T00:00:00.000Z';

const project: Project = {
  id: 'p1',
  name: 'مشروع',
  description: 'وصف',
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

const group: SentenceGroup = {
  id: 'g1',
  projectId: 'p1',
  name: 'مجموعة',
  color: 'slate',
  collapsed: false,
  createdAt: iso,
  updatedAt: iso,
};

const sentences: Sentence[] = [
  sentence({ id: 's1', content: 'فكرة أولى', typeId: 'type_idea', order: 0 }),
  sentence({ id: 's2', content: 'ملاحظة ثانية', typeId: 'type_note', colorOverride: 'orange', order: 1 }),
  sentence({ id: 's3', content: 'مهمة ثالثة', typeId: 'type_task', groupId: 'g1', order: 2 }),
  sentence({ id: 's4', content: 'آخر جملة مكتوبة', typeId: 'type_question', groupId: 'g1', order: 3 }),
];

function dataset(): AppData {
  return {
    ...emptyData(),
    projects: [project],
    sentences,
    groups: [group],
  };
}

describe('sentence persistence round trip', () => {
  it('returns every sentence field unchanged after save and load', () => {
    const storage = createMemoryStorage();
    const repository = createRepository(storage);
    repository.save(dataset());
    const loaded = repository.load();
    expect(loaded).not.toBeNull();
    expect(loaded?.data.sentences).toHaveLength(sentences.length);
    expect(loaded?.data.sentences).toEqual(sentences);
    expect(loaded?.data.groups).toEqual([group]);
  });

  it('keeps the type set through the real store actions and the persistence layer', () => {
    const storage = createMemoryStorage();
    const repository = createRepository(storage);
    useApp.getState().replaceAllData(dataset());

    useApp.getState().setSentencesType(['s1'], 'type_question');
    useApp.getState().setSentencesColorOverride(['s2'], 'pink');
    useApp.getState().updateSentence('s4', { content: 'آخر جملة بعد التعديل' });

    repository.save(toAppData(useApp.getState()));
    const loaded = repository.load()?.data;
    const byId = new Map((loaded?.sentences ?? []).map((item) => [item.id, item]));

    expect(byId.get('s1')?.typeId).toBe('type_question');
    expect(byId.get('s2')?.colorOverride).toBe('pink');
    expect(byId.get('s2')?.typeId).toBe('type_note');
    expect(byId.get('s3')?.groupId).toBe('g1');
    expect(byId.get('s4')?.content).toBe('آخر جملة بعد التعديل');
    expect(byId.get('s4')?.typeId).toBe('type_question');
  });

  it('keeps a freshly typed sentence and its type after a second save cycle', () => {
    const storage = createMemoryStorage();
    const repository = createRepository(storage);
    useApp.getState().replaceAllData(dataset());

    const projectId = useApp.getState().createProject({ name: 'مشروع جديد' });
    useApp.getState().addSentence(projectId, { content: 'جملة جديدة تمامًا' });
    const added = useApp
      .getState()
      .sentences.filter((item) => item.projectId === projectId)
      .sort((a, b) => a.order - b.order);
    expect(added).toHaveLength(1);
    useApp.getState().setSentencesType([added[0].id], 'type_idea');

    repository.save(toAppData(useApp.getState()));
    const first = repository.load()?.data;
    const stored = first?.sentences.find((item) => item.id === added[0].id);
    expect(stored?.content).toBe('جملة جديدة تمامًا');
    expect(stored?.typeId).toBe('type_idea');

    // a reload writes the sanitised data back; the fields must survive that second cycle too
    repository.save(first as AppData);
    const second = repository.load()?.data;
    const again = second?.sentences.find((item) => item.id === added[0].id);
    expect(again?.content).toBe('جملة جديدة تمامًا');
    expect(again?.typeId).toBe('type_idea');
  });
});
