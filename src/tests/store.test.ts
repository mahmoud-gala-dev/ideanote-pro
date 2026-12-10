import { beforeEach, describe, expect, it } from 'vitest';
import { useApp } from '../store/store';
import { emptyData } from '../lib/storage';
import { resolveSentenceColor } from '../lib/colors';
import { liveSentences } from '../lib/text';
import type { Sentence } from '../types';

function reset() {
  useApp.setState({
    ...emptyData(),
    route: { name: 'home' },
    selection: [],
    query: '',
    panelOpen: true,
    panelTab: 'merge',
    editingId: null,
    toast: null,
    past: [],
    future: [],
    dirty: false,
    lastSavedAt: null,
    dataVersion: 0,
    searchOpen: false,
    shortcutsOpen: false,
    mergeDraft: null,
  });
}

const state = () => useApp.getState();
const sentencesOf = (projectId: string) => liveSentences(state().sentences.filter((s) => s.projectId === projectId));

beforeEach(() => reset());

describe('projects', () => {
  it('creates a project, opens a tab and routes to it', () => {
    const id = state().createProject({ name: 'مشروع تجريبي', description: 'وصف', color: 'blue', icon: 'star' });
    expect(state().projects).toHaveLength(1);
    expect(state().ui.openProjectIds).toContain(id);
    expect(state().ui.activeProjectId).toBe(id);
    expect(state().route).toEqual({ name: 'project', projectId: id });
    expect(state().projects[0].name).toBe('مشروع تجريبي');
  });

  it('falls back to a default name for blank input', () => {
    state().createProject({ name: '   ' });
    expect(state().projects[0].name).toBe('مشروع بدون اسم');
  });

  it('duplicates a project with its sentences and groups', () => {
    const id = state().createProject({ name: 'أصل' });
    const s1 = state().addSentence(id, { content: 'جملة أولى' })!;
    const s2 = state().addSentence(id, { content: 'جملة تانية' })!;
    const groupId = state().createGroup(id, [s1, s2])!;
    const copyId = state().duplicateProject(id)!;
    expect(state().projects).toHaveLength(2);
    const copy = sentencesOf(copyId);
    expect(copy.map((s) => s.content)).toEqual(['جملة أولى', 'جملة تانية']);
    expect(new Set(copy.map((s) => s.groupId)).size).toBe(1);
    expect(copy[0].groupId).not.toBe(groupId);
  });

  it('soft deletes, restores and purges', () => {
    const id = state().createProject({ name: 'مشروع' });
    state().trashProject(id);
    expect(state().projects[0].deletedAt).toBeTruthy();
    state().restoreProject(id);
    expect(state().projects[0].deletedAt).toBeNull();
    state().purgeProject(id);
    expect(state().projects).toHaveLength(0);
  });
});

describe('sentences', () => {
  it('appends sentences in order', () => {
    const id = state().createProject({ name: 'p' });
    state().addSentence(id, { content: 'أ' });
    state().addSentence(id, { content: 'ب' });
    state().addSentence(id, { content: 'ج' });
    expect(sentencesOf(id).map((s) => s.content)).toEqual(['أ', 'ب', 'ج']);
    expect(sentencesOf(id).map((s) => s.order)).toEqual([0, 1, 2]);
  });

  it('inserts after a specific sentence', () => {
    const id = state().createProject({ name: 'p' });
    const first = state().addSentence(id, { content: 'أ' })!;
    state().addSentence(id, { content: 'ج' });
    state().addSentence(id, { content: 'ب', afterId: first });
    expect(sentencesOf(id).map((s) => s.content)).toEqual(['أ', 'ب', 'ج']);
  });

  it('updates content and keeps a revision', () => {
    const id = state().createProject({ name: 'p' });
    const sid = state().addSentence(id, { content: 'قديم' })!;
    state().updateSentence(sid, { content: 'جديد' });
    expect(state().sentences.find((s) => s.id === sid)?.content).toBe('جديد');
    expect(state().revisions.some((r) => r.action === 'تعديل جملة')).toBe(true);
  });

  it('soft deletes sentences and restores them', () => {
    const id = state().createProject({ name: 'p' });
    const sid = state().addSentence(id, { content: 'أ' })!;
    state().deleteSentences([sid]);
    expect(sentencesOf(id)).toHaveLength(0);
    expect(state().sentences.find((s) => s.id === sid)?.deletedAt).toBeTruthy();
    state().restoreSentence(sid);
    expect(sentencesOf(id)).toHaveLength(1);
  });

  it('duplicates selected sentences right after the last one', () => {
    const id = state().createProject({ name: 'p' });
    const a = state().addSentence(id, { content: 'أ' })!;
    const b = state().addSentence(id, { content: 'ب' })!;
    state().addSentence(id, { content: 'ج' });
    state().duplicateSentences([a, b]);
    expect(sentencesOf(id).map((s) => s.content)).toEqual(['أ', 'ب', 'أ', 'ب', 'ج']);
  });

  it('reorders sentences and reassigns order values', () => {
    const id = state().createProject({ name: 'p' });
    const a = state().addSentence(id, { content: 'أ' })!;
    const b = state().addSentence(id, { content: 'ب' })!;
    const c = state().addSentence(id, { content: 'ج' })!;
    state().moveSentences(id, [c, a, b]);
    expect(sentencesOf(id).map((s) => s.content)).toEqual(['ج', 'أ', 'ب']);
    expect(sentencesOf(id).map((s) => s.order)).toEqual([0, 1, 2]);
  });

  it('splits a sentence into parts in place', () => {
    const id = state().createProject({ name: 'p' });
    const sid = state().addSentence(id, { content: 'أ. ب. ج.' })!;
    state().addSentence(id, { content: 'بعدها' });
    state().splitSentence(sid, ['أ.', 'ب.', 'ج.']);
    expect(sentencesOf(id).map((s) => s.content)).toEqual(['أ.', 'ب.', 'ج.', 'بعدها']);
    expect(state().revisions[0].action).toBe('فصل جملة');
  });

  it('toggles flags, font size and alignment for a batch', () => {
    const id = state().createProject({ name: 'p' });
    const a = state().addSentence(id, { content: 'أ' })!;
    const b = state().addSentence(id, { content: 'ب' })!;
    state().toggleSentencesFlag([a, b], 'bold');
    state().setSentencesFontSize([a, b], 20);
    state().setSentencesAlign([a, b], 'center');
    const rows: Sentence[] = state().sentences.filter((s) => [a, b].includes(s.id));
    expect(rows.every((s) => s.bold && s.fontSize === 20 && s.align === 'center')).toBe(true);
  });
});

describe('groups', () => {
  it('groups sentences without merging them', () => {
    const id = state().createProject({ name: 'p' });
    const a = state().addSentence(id, { content: 'أ' })!;
    const b = state().addSentence(id, { content: 'ب' })!;
    const c = state().addSentence(id, { content: 'ج' })!;
    const groupId = state().createGroup(id, [a, c], 'مجموعة الأفكار')!;
    const live = sentencesOf(id);
    expect(live).toHaveLength(3);
    expect(live.filter((s) => s.groupId === groupId).map((s) => s.content)).toEqual(['أ', 'ج']);
    expect(live.find((s) => s.id === b)?.groupId).toBeNull();
    expect(state().groups[0].name).toBe('مجموعة الأفكار');
  });

  it('keeps sentences when a group is dissolved', () => {
    const id = state().createProject({ name: 'p' });
    const a = state().addSentence(id, { content: 'أ' })!;
    const b = state().addSentence(id, { content: 'ب' })!;
    const groupId = state().createGroup(id, [a, b])!;
    state().dissolveGroup(groupId);
    expect(state().groups).toHaveLength(0);
    expect(sentencesOf(id)).toHaveLength(2);
    expect(state().sentences.every((s) => s.groupId === null)).toBe(true);
  });

  it('removes a sentence from a group without deleting it', () => {
    const id = state().createProject({ name: 'p' });
    const a = state().addSentence(id, { content: 'أ' })!;
    const b = state().addSentence(id, { content: 'ب' })!;
    const groupId = state().createGroup(id, [a, b])!;
    state().removeFromGroup([a]);
    expect(state().sentences.find((s) => s.id === a)?.groupId).toBeNull();
    expect(state().sentences.find((s) => s.id === a)?.deletedAt).toBeNull();
    expect(state().groups[0].id).toBe(groupId);
    expect(sentencesOf(id)).toHaveLength(2);
  });

  it('adds a sentence to an existing group and keeps the block together', () => {
    const id = state().createProject({ name: 'p' });
    const a = state().addSentence(id, { content: 'أ' })!;
    const b = state().addSentence(id, { content: 'ب' })!;
    const c = state().addSentence(id, { content: 'ج' })!;
    const groupId = state().createGroup(id, [a])!;
    state().addToGroup(groupId, [c]);
    const live = sentencesOf(id);
    expect(live.filter((s) => s.groupId === groupId).map((s) => s.content)).toEqual(['أ', 'ج']);
    expect(live.find((s) => s.id === b)?.groupId).toBeNull();
  });

  it('collapses and renames a group', () => {
    const id = state().createProject({ name: 'p' });
    const a = state().addSentence(id, { content: 'أ' })!;
    const groupId = state().createGroup(id, [a])!;
    state().updateGroup(groupId, { name: 'اسم جديد', collapsed: true });
    expect(state().groups[0]).toMatchObject({ name: 'اسم جديد', collapsed: true });
  });

  it('moves a whole group up and down', () => {
    const id = state().createProject({ name: 'p' });
    state().addSentence(id, { content: 'أ' });
    const b = state().addSentence(id, { content: 'ب' })!;
    const groupId = state().createGroup(id, [b])!;
    state().moveGroup(groupId, -1);
    expect(sentencesOf(id).map((s) => s.content)).toEqual(['ب', 'أ']);
  });
});

describe('smart colours and sentence types', () => {
  it('uses the type colour when there is no override', () => {
    const id = state().createProject({ name: 'p' });
    const sid = state().addSentence(id, { content: 'أ' })!;
    const idea = state().types.find((t) => t.name === 'فكرة رئيسية')!;
    state().setSentencesType([sid], idea.id);
    const sentence = state().sentences.find((s) => s.id === sid)!;
    expect(resolveSentenceColor(sentence, state().types)).toBe(idea.color);
  });

  it('recolours every sentence of a type when the type colour changes', () => {
    const id = state().createProject({ name: 'p' });
    const a = state().addSentence(id, { content: 'أ' })!;
    const b = state().addSentence(id, { content: 'ب' })!;
    const note = state().types.find((t) => t.name === 'ملاحظة')!;
    state().setSentencesType([a, b], note.id);
    state().updateType(note.id, { color: 'pink' });
    const rows = state().sentences.filter((s) => [a, b].includes(s.id));
    expect(rows.map((s) => resolveSentenceColor(s, state().types))).toEqual(['pink', 'pink']);
  });

  it('lets a sentence keep its own override', () => {
    const id = state().createProject({ name: 'p' });
    const a = state().addSentence(id, { content: 'أ' })!;
    const b = state().addSentence(id, { content: 'ب' })!;
    const idea = state().types.find((t) => t.name === 'فكرة رئيسية')!;
    state().setSentencesType([a, b], idea.id);
    state().setSentencesColorOverride([a], 'orange');
    state().updateType(idea.id, { color: 'green' });
    const rows = state().sentences.filter((s) => [a, b].includes(s.id));
    expect(resolveSentenceColor(rows.find((s) => s.id === a)!, state().types)).toBe('orange');
    expect(resolveSentenceColor(rows.find((s) => s.id === b)!, state().types)).toBe('green');
  });

  it('keeps a visible colour when a type is deleted', () => {
    const id = state().createProject({ name: 'p' });
    const a = state().addSentence(id, { content: 'أ' })!;
    const task = state().types.find((t) => t.name === 'مهمة')!;
    state().setSentencesType([a], task.id);
    state().deleteType(task.id);
    const sentence = state().sentences.find((s) => s.id === a)!;
    expect(sentence.typeId).toBeNull();
    expect(resolveSentenceColor(sentence, state().types)).toBe(task.color);
  });

  it('creates new custom types', () => {
    state().createType('اقتباس', 'cyan');
    expect(state().types.some((t) => t.name === 'اقتباس' && t.color === 'cyan')).toBe(true);
  });
});

describe('snippets', () => {
  it('inserts a snippet without deleting the library copy', () => {
    const id = state().createProject({ name: 'p' });
    const snippetId = state().createSnippet({ title: 'مقتطف', content: 'نص المقتطف', color: 'purple' });
    state().insertSnippet(id, snippetId);
    expect(state().snippets).toHaveLength(1);
    expect(sentencesOf(id).map((s) => s.content)).toEqual(['نص المقتطف']);
  });

  it('merges into a new project document', () => {
    const id = state().createProject({ name: 'p' });
    state().addSentence(id, { content: 'أ' });
    const newId = state().saveMergedAsProject('أ ب', 'نص مدموج');
    expect(state().projects).toHaveLength(2);
    expect(sentencesOf(newId).map((s) => s.content)).toEqual(['أ ب']);
  });

  it('keeps snippets when a category is deleted', () => {
    state().createCategory('أفكار');
    const categoryId = state().categories[0].id;
    state().createSnippet({ title: 'مقتطف', content: 'نص', categoryId });
    state().deleteCategory(categoryId);
    expect(state().snippets[0].categoryId).toBeNull();
    expect(state().snippets).toHaveLength(1);
  });
});

describe('tabs', () => {
  it('keeps selection per tab and restores it', () => {
    const first = state().createProject({ name: 'أول' });
    const a = state().addSentence(first, { content: 'أ' })!;
    state().setSelection([a]);
    const second = state().createProject({ name: 'تاني' });
    expect(state().ui.openProjectIds).toEqual([first, second]);
    expect(state().selection).toEqual([]);
    state().openProject(first);
    expect(state().selection).toEqual([a]);
  });

  it('closes a tab and falls back to the previous one', () => {
    const first = state().createProject({ name: 'أول' });
    const second = state().createProject({ name: 'تاني' });
    state().closeTab(second);
    expect(state().ui.openProjectIds).toEqual([first]);
    expect(state().ui.activeProjectId).toBe(first);
    expect(state().route).toEqual({ name: 'project', projectId: first });
  });

  it('keeps scroll position per tab', () => {
    const first = state().createProject({ name: 'أول' });
    state().saveTabState(first, { scrollTop: 480 });
    expect(state().ui.tabs[first].scrollTop).toBe(480);
  });
});

describe('undo and redo', () => {
  it('undoes and redoes a mutation', () => {
    const id = state().createProject({ name: 'p' });
    state().addSentence(id, { content: 'أ' });
    expect(state().sentences).toHaveLength(1);
    state().undo();
    expect(state().sentences).toHaveLength(0);
    state().redo();
    expect(state().sentences).toHaveLength(1);
  });

  it('clears the redo stack after a new change', () => {
    const id = state().createProject({ name: 'p' });
    state().addSentence(id, { content: 'أ' });
    state().undo();
    state().addSentence(id, { content: 'ب' });
    expect(state().future).toHaveLength(0);
  });

  it('caps the history length', () => {
    const id = state().createProject({ name: 'p' });
    for (let index = 0; index < 60; index += 1) state().addSentence(id, { content: `جملة ${index}` });
    expect(state().past.length).toBeLessThanOrEqual(40);
  });
});

describe('import and backup', () => {
  it('remaps ids when merging imported data', () => {
    const source = emptyData();
    source.projects.push({
      id: 'old',
      name: 'مستورد',
      description: '',
      color: 'blue',
      icon: 'folder',
      layout: 'flow',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
      deletedAt: null,
      pinned: false,
    });
    source.sentences.push({
      id: 'old-sentence',
      projectId: 'old',
      content: 'جملة مستوردة',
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
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
      deletedAt: null,
    });
    state().mergeData(source);
    expect(state().projects).toHaveLength(1);
    expect(state().projects[0].id).not.toBe('old');
    expect(state().sentences[0].projectId).toBe(state().projects[0].id);
    expect(state().sentences[0].content).toBe('جملة مستوردة');
  });

  it('replaces everything from a backup', () => {
    const id = state().createProject({ name: 'قبل' });
    state().addSentence(id, { content: 'أ' });
    const backup = emptyData();
    backup.projects.push({ ...state().projects[0], id: 'bk', name: 'من النسخة' });
    state().replaceAllData(backup);
    expect(state().projects).toHaveLength(1);
    expect(state().projects[0].name).toBe('من النسخة');
    expect(state().sentences).toHaveLength(0);
  });
});
