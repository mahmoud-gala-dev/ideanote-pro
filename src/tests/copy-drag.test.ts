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
const textsOf = (projectId: string) =>
  liveSentences(state().sentences.filter((s) => s.projectId === projectId)).map((s) => s.content);

beforeEach(() => reset());

describe('copying a sentence by drop', () => {
  it('keeps the original and puts the copy at the requested index', () => {
    const projectId = state().createProject({ name: 'مشروع' });
    state().addSentence(projectId, { content: 'أولى' });
    state().addSentence(projectId, { content: 'تانية' });
    const third = state().addSentence(projectId, { content: 'تالتة' })!;

    const created = state().duplicateSentencesAt([third], { index: 0 });
    expect(created).toHaveLength(1);
    expect(textsOf(projectId)).toEqual(['تالتة', 'أولى', 'تانية', 'تالتة']);
    expect(state().sentences.find((s) => s.id === created[0])?.content).toBe('تالتة');
    expect(state().sentences.find((s) => s.id === third)).toBeTruthy();
  });

  it('appends at the end when no index is given', () => {
    const projectId = state().createProject({ name: 'مشروع' });
    state().addSentence(projectId, { content: 'أولى' });
    const second = state().addSentence(projectId, { content: 'تانية' })!;
    state().duplicateSentencesAt([second]);
    expect(textsOf(projectId)).toEqual(['أولى', 'تانية', 'تانية']);
  });

  it('copies into a group and keeps the original where it was', () => {
    const projectId = state().createProject({ name: 'مشروع' });
    const a = state().addSentence(projectId, { content: 'أولى' })!;
    const b = state().addSentence(projectId, { content: 'تانية' })!;
    const c = state().addSentence(projectId, { content: 'تالتة' })!;
    const groupId = state().createGroup(projectId, [b, c], 'مجموعة')!;

    const created = state().duplicateSentencesAt([a], { groupId });
    expect(created).toHaveLength(1);
    const copy = state().sentences.find((s) => s.id === created[0])!;
    expect(copy.groupId).toBe(groupId);
    expect(state().sentences.find((s) => s.id === a)?.groupId).toBeNull();
    expect(textsOf(projectId)).toEqual(['أولى', 'تانية', 'تالتة', 'أولى']);
  });

  it('copies a multi selection in order', () => {
    const projectId = state().createProject({ name: 'مشروع' });
    const a = state().addSentence(projectId, { content: 'أولى' })!;
    const b = state().addSentence(projectId, { content: 'تانية' })!;
    state().addSentence(projectId, { content: 'تالتة' });
    const created = state().duplicateSentencesAt([a, b], { index: 1 });
    expect(created).toHaveLength(2);
    expect(textsOf(projectId)).toEqual(['أولى', 'أولى', 'تانية', 'تانية', 'تالتة']);
  });

  it('places a copy at a free-layout spot without moving the original', () => {
    const projectId = state().createProject({ name: 'لوحة' });
    state().setProjectLayout(projectId, 'free');
    const id = state().addSentence(projectId, { content: 'جملة' })!;
    state().setFreePositions(projectId, { [id]: { x: 40, y: 60 } });

    const created = state().duplicateSentencesAt([id], { position: { x: 200, y: 120 } });
    const copy = state().sentences.find((s) => s.id === created[0])!;
    const original = state().sentences.find((s) => s.id === id)!;
    expect({ x: copy.freeX, y: copy.freeY }).toEqual({ x: 200, y: 120 });
    expect({ x: original.freeX, y: original.freeY }).toEqual({ x: 40, y: 60 });
  });

  it('carries the sentence formatting, note and favorite over to the copy', () => {
    const projectId = state().createProject({ name: 'مشروع' });
    const id = state().addSentence(projectId, { content: 'منسقة' })!;
    state().updateSentence(id, { bold: true, note: 'ملاحظة', favorite: true, colorOverride: 'rose' });
    const created = state().duplicateSentencesAt([id], { index: 0 });
    const copy = state().sentences.find((s) => s.id === created[0])!;
    expect(copy.bold).toBe(true);
    expect(copy.note).toBe('ملاحظة');
    expect(copy.favorite).toBe(true);
    expect(copy.colorOverride).toBe('rose');
  });

  it('ignores unknown or deleted ids', () => {
    const projectId = state().createProject({ name: 'مشروع' });
    const id = state().addSentence(projectId, { content: 'جملة' })!;
    state().deleteSentences([id]);
    expect(state().duplicateSentencesAt([id])).toEqual([]);
    expect(state().duplicateSentencesAt(['nope'])).toEqual([]);
  });

  it('can be undone', () => {
    const projectId = state().createProject({ name: 'مشروع' });
    const id = state().addSentence(projectId, { content: 'جملة' })!;
    state().duplicateSentencesAt([id], { index: 0 });
    expect(textsOf(projectId)).toHaveLength(2);
    state().undo();
    expect(textsOf(projectId)).toHaveLength(1);
  });
});
