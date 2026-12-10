import { describe, expect, it } from 'vitest';
import { COLOR_KEYS, SENTENCE_COLORS, colorTokens, isColorKey } from '../lib/palette';
import { createMemoryStorage, createRepository, emptyData } from '../lib/storage';
import { toAppData, useApp } from '../store/store';

const seed = () => {
  useApp.getState().replaceAllData(emptyData());
  const projectId = useApp.getState().createProject({ name: 'مشروع' });
  const first = useApp.getState().addSentence(projectId, { content: 'جملة أولى' });
  const second = useApp.getState().addSentence(projectId, { content: 'جملة ثانية' });
  return { projectId, first: first as string, second: second as string };
};

describe('colour palette', () => {
  it('offers many distinct colours with unique keys and readable labels', () => {
    expect(SENTENCE_COLORS.length).toBeGreaterThanOrEqual(16);
    expect(new Set(COLOR_KEYS).size).toBe(COLOR_KEYS.length);
    expect(new Set(SENTENCE_COLORS.map((color) => color.solid)).size).toBe(SENTENCE_COLORS.length);
    for (const color of SENTENCE_COLORS) {
      expect(color.labelAr.length).toBeGreaterThan(1);
      expect(color.soft).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(isColorKey(color.key)).toBe(true);
    }
  });

  it('keeps older stored colours valid and falls back for unknown ones', () => {
    expect(isColorKey('blue')).toBe(true);
    expect(isColorKey('teal')).toBe(true);
    expect(isColorKey('not-a-colour')).toBe(false);
    expect(colorTokens('brown').key).toBe('brown');
  });
});

describe('sentence on its own line', () => {
  it('sets and clears the flag on the selected sentences only', () => {
    const { first, second } = seed();
    useApp.getState().setSentencesOwnLine([first], true);
    const byId = new Map(useApp.getState().sentences.map((sentence) => [sentence.id, sentence]));
    expect(byId.get(first)?.ownLine).toBe(true);
    expect(byId.get(second)?.ownLine).toBe(false);

    useApp.getState().setSentencesOwnLine([first], false);
    expect(useApp.getState().sentences.find((s) => s.id === first)?.ownLine).toBe(false);
  });

  it('survives a save and reload', () => {
    const { first } = seed();
    useApp.getState().setSentencesOwnLine([first], true);
    const storage = createMemoryStorage();
    const repository = createRepository(storage);
    repository.save(toAppData(useApp.getState()));
    const loaded = repository.load()?.data;
    expect(loaded?.sentences.find((s) => s.id === first)?.ownLine).toBe(true);
  });
});

describe('new block from a single sentence', () => {
  it('puts the sentence in a group without merging or changing its text', () => {
    const { projectId, first, second } = seed();
    const groupId = useApp.getState().createGroup(projectId, [first]);
    expect(groupId).toBeTruthy();

    const state = useApp.getState();
    const sentence = state.sentences.find((s) => s.id === first);
    expect(sentence?.groupId).toBe(groupId);
    expect(sentence?.content).toBe('جملة أولى');
    expect(state.sentences.find((s) => s.id === second)?.groupId).toBeNull();
    expect(state.groups.find((g) => g.id === groupId)?.name).toBeTruthy();

    useApp.getState().dissolveGroup(groupId as string);
    const after = useApp.getState();
    expect(after.sentences.find((s) => s.id === first)?.groupId).toBeNull();
    expect(after.sentences.find((s) => s.id === first)?.content).toBe('جملة أولى');
    expect(after.sentences.filter((s) => !s.deletedAt)).toHaveLength(2);
  });
});

describe('focus mode', () => {
  it('toggles on and off and leaves the sentences untouched', () => {
    const { first } = seed();
    useApp.getState().setSentencesType([first], 'type_note');
    expect(useApp.getState().focusMode).toBe(false);

    useApp.getState().toggleFocusMode();
    expect(useApp.getState().focusMode).toBe(true);
    expect(useApp.getState().sentences.find((s) => s.id === first)?.typeId).toBe('type_note');

    useApp.getState().setFocusMode(false);
    expect(useApp.getState().focusMode).toBe(false);
    expect(useApp.getState().sentences.find((s) => s.id === first)?.content).toBe('جملة أولى');
  });
});
