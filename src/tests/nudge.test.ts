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
    panMode: false,
  });
}

const state = () => useApp.getState();
const textsOf = (projectId: string) =>
  liveSentences(state().sentences.filter((s) => s.projectId === projectId)).map((s) => s.content);

beforeEach(() => reset());

describe('nudging sentences with the keyboard', () => {
  it('moves a sentence down and up inside its own list', () => {
    const projectId = state().createProject({ name: 'مشروع' });
    state().addSentence(projectId, { content: 'أولى' });
    const second = state().addSentence(projectId, { content: 'تانية' })!;
    state().addSentence(projectId, { content: 'تالتة' });

    state().nudgeSentences([second], 1);
    expect(textsOf(projectId)).toEqual(['أولى', 'تالتة', 'تانية']);
    state().nudgeSentences([second], -1);
    expect(textsOf(projectId)).toEqual(['أولى', 'تانية', 'تالتة']);
  });

  it('stops at the ends of the list', () => {
    const projectId = state().createProject({ name: 'مشروع' });
    const first = state().addSentence(projectId, { content: 'أولى' })!;
    state().addSentence(projectId, { content: 'تانية' });
    state().nudgeSentences([first], -1);
    expect(textsOf(projectId)).toEqual(['أولى', 'تانية']);
  });

  it('does not push a sentence out of its group', () => {
    const projectId = state().createProject({ name: 'مشروع' });
    state().addSentence(projectId, { content: 'برّه' });
    const a = state().addSentence(projectId, { content: 'جوه ١' })!;
    const b = state().addSentence(projectId, { content: 'جوه ٢' })!;
    state().createGroup(projectId, [a, b], 'مجموعة');
    state().nudgeSentences([a], -1);
    expect(textsOf(projectId)).toEqual(['برّه', 'جوه ١', 'جوه ٢']);
    state().nudgeSentences([b], 1);
    expect(textsOf(projectId)).toEqual(['برّه', 'جوه ١', 'جوه ٢']);
  });

  it('moves a selection together', () => {
    const projectId = state().createProject({ name: 'مشروع' });
    const a = state().addSentence(projectId, { content: 'أولى' })!;
    const b = state().addSentence(projectId, { content: 'تانية' })!;
    state().addSentence(projectId, { content: 'تالتة' });
    state().nudgeSentences([a, b], 1);
    expect(textsOf(projectId)).toEqual(['تالتة', 'أولى', 'تانية']);
  });
});

describe('hand tool state', () => {
  it('toggles pan mode and drops the editing caret', () => {
    expect(state().panMode).toBe(false);
    state().setEditing('sen_x');
    state().togglePanMode();
    expect(state().panMode).toBe(true);
    expect(state().editingId).toBeNull();
    state().togglePanMode();
    expect(state().panMode).toBe(false);
  });
});
