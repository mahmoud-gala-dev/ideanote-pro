import { beforeEach, describe, expect, it } from 'vitest';
import { useApp } from '../store/store';
import { emptyData } from '../lib/storage';
import { liveSentences } from '../lib/text';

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

describe('transferSentences', () => {
  it('moves a sentence into another project at the end', () => {
    const from = state().createProject({ name: 'الأول' });
    const to = state().createProject({ name: 'التاني' });
    state().addSentence(to, { content: 'موجودة قبل كده' });
    const [moving] = state().addSentences(from, ['جملة هتتنقل']);
    state().addSentences(from, ['جملة تفضل مكانها']);

    const count = state().transferSentences(to, [moving], 'move');

    expect(count).toBe(1);
    expect(sentencesOf(from).map((s) => s.content)).toEqual(['جملة تفضل مكانها']);
    expect(sentencesOf(to).map((s) => s.content)).toEqual(['موجودة قبل كده', 'جملة هتتنقل']);
  });

  it('copies without touching the original and gives the copy a new id', () => {
    const from = state().createProject({ name: 'أصل' });
    const to = state().createProject({ name: 'هدف' });
    const [original] = state().addSentences(from, ['جملة مشتركة']);

    state().transferSentences(to, [original], 'copy');

    expect(sentencesOf(from)).toHaveLength(1);
    const copied = sentencesOf(to);
    expect(copied).toHaveLength(1);
    expect(copied[0].content).toBe('جملة مشتركة');
    expect(copied[0].id).not.toBe(original);
  });

  it('drops the group link and free position when the sentence changes project', () => {
    const from = state().createProject({ name: 'أصل' });
    const to = state().createProject({ name: 'هدف' });
    const ids = state().addSentences(from, ['جملة في كتلة']);
    state().createGroup(from, ids, 'كتلة');
    state().setFreePositions(from, { [ids[0]]: { x: 40, y: 60 } });

    state().transferSentences(to, ids, 'move');

    const [moved] = sentencesOf(to);
    expect(moved.groupId).toBeNull();
    expect(moved.freeX).toBeNull();
    expect(moved.freeY).toBeNull();
  });

  it('moves a whole selection in its visual order', () => {
    const from = state().createProject({ name: 'أصل' });
    const to = state().createProject({ name: 'هدف' });
    const ids = state().addSentences(from, ['واحد', 'اتنين', 'تلاتة']);

    state().transferSentences(to, [ids[2], ids[0]], 'move');

    expect(sentencesOf(to).map((s) => s.content)).toEqual(['واحد', 'تلاتة']);
    expect(sentencesOf(from).map((s) => s.content)).toEqual(['اتنين']);
  });

  it('does nothing for the project the sentence already lives in', () => {
    const project = state().createProject({ name: 'نفس المشروع' });
    const ids = state().addSentences(project, ['جملة']);

    expect(state().transferSentences(project, ids, 'move')).toBe(0);
    expect(sentencesOf(project)).toHaveLength(1);
  });

  it('is undoable', () => {
    const from = state().createProject({ name: 'أصل' });
    const to = state().createProject({ name: 'هدف' });
    const ids = state().addSentences(from, ['جملة راجعة']);

    state().transferSentences(to, ids, 'move');
    state().undo();

    expect(sentencesOf(from).map((s) => s.content)).toEqual(['جملة راجعة']);
    expect(sentencesOf(to)).toHaveLength(0);
  });
});
