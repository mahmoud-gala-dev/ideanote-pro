import { beforeEach, describe, expect, it } from 'vitest';
import { useApp } from '../store/store';
import { emptyData } from '../lib/storage';
import { DEMO_FREE_PROJECT_ID, DEMO_MAIN_PROJECT_ID, buildDemoData, demoStatus, isDemoId, stripDemo } from '../lib/demo';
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

beforeEach(() => reset());

describe('demo bundle', () => {
  it('builds two projects whose rows all point at something that exists', () => {
    const demo = buildDemoData();
    expect(demo.projects.map((p) => p.id)).toEqual([DEMO_MAIN_PROJECT_ID, DEMO_FREE_PROJECT_ID]);

    const projectIds = new Set(demo.projects.map((p) => p.id));
    const groupIds = new Set(demo.groups.map((g) => g.id));
    const typeIds = new Set([...demo.types.map((t) => t.id), 'type_idea', 'type_note', 'type_question', 'type_task']);
    const categoryIds = new Set(demo.categories.map((c) => c.id));

    expect(demo.sentences.length).toBeGreaterThan(25);
    for (const sentence of demo.sentences) {
      expect(projectIds.has(sentence.projectId)).toBe(true);
      expect(sentence.groupId === null || groupIds.has(sentence.groupId)).toBe(true);
      expect(sentence.typeId === null || typeIds.has(sentence.typeId)).toBe(true);
      expect(sentence.content.trim().length).toBeGreaterThan(0);
    }
    for (const group of demo.groups) expect(projectIds.has(group.projectId)).toBe(true);
    for (const snippet of demo.snippets) {
      expect(snippet.categoryId === null || categoryIds.has(snippet.categoryId)).toBe(true);
    }
  });

  it('gives every project a gap-free, unique order', () => {
    const demo = buildDemoData();
    for (const project of demo.projects) {
      const orders = demo.sentences
        .filter((s) => s.projectId === project.id)
        .map((s) => s.order)
        .sort((a, b) => a - b);
      expect(orders).toEqual(orders.map((_, index) => index));
    }
  });

  it('covers the features it is meant to demonstrate', () => {
    const demo = buildDemoData();
    const main = demo.sentences.filter((s) => s.projectId === DEMO_MAIN_PROJECT_ID);
    expect(main.some((s) => s.favorite)).toBe(true);
    expect(main.some((s) => s.deletedAt !== null)).toBe(true);
    expect(main.some((s) => s.colorOverride !== null)).toBe(true);
    expect(main.some((s) => s.note.length > 0)).toBe(true);
    expect(main.some((s) => s.bold)).toBe(true);
    expect(main.some((s) => s.italic)).toBe(true);
    expect(main.some((s) => s.underline)).toBe(true);
    expect(main.some((s) => s.strike)).toBe(true);
    expect(main.some((s) => s.align === 'center')).toBe(true);
    expect(main.some((s) => s.fontSize >= 20)).toBe(true);
    expect(main.some((s) => s.fontSize <= 12)).toBe(true);
    expect(demo.groups.some((g) => g.collapsed)).toBe(true);
    expect(demo.groups.filter((g) => !g.collapsed).length).toBeGreaterThanOrEqual(3);
    expect(demo.snippets.length).toBeGreaterThanOrEqual(4);
    const free = demo.sentences.filter((s) => s.projectId === DEMO_FREE_PROJECT_ID);
    expect(free.every((s) => s.freeX !== null && s.freeY !== null)).toBe(true);
  });

  it('strips the demo and leaves the user rows alone', () => {
    const mine = { ...emptyData() };
    mine.projects = [
      { id: 'prj_mine', name: 'مشروعي', description: '', color: 'blue', icon: 'star', layout: 'flow', createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z', deletedAt: null, pinned: false },
    ];
    mine.types = [{ id: 'type_mine', name: 'نوعي', color: 'green', createdAt: '2026-01-01T00:00:00.000Z' }];
    const demo = buildDemoData();
    const mixed = {
      ...mine,
      projects: [...mine.projects, ...demo.projects],
      sentences: demo.sentences,
      groups: demo.groups,
      snippets: demo.snippets,
      categories: demo.categories,
      types: [...mine.types, ...demo.types],
    };
    expect(demoStatus(mixed)).toEqual({ present: true, projects: 2, sentences: demo.sentences.filter((s) => !s.deletedAt).length, snippets: demo.snippets.length });
    const cleaned = stripDemo(mixed);
    expect(cleaned.projects.map((p) => p.id)).toEqual(['prj_mine']);
    expect(cleaned.types.map((t) => t.id)).toEqual(['type_mine']);
    expect(cleaned.sentences).toHaveLength(0);
    expect(cleaned.groups).toHaveLength(0);
    expect(cleaned.snippets).toHaveLength(0);
    expect(cleaned.categories).toHaveLength(0);
    expect(demoStatus(cleaned).present).toBe(false);
  });
});

describe('demo store actions', () => {
  it('adds the demo, opens its tab, and reports it in settings', () => {
    state().loadDemo();
    expect(state().projects.filter((p) => isDemoId(p.id))).toHaveLength(2);
    expect(state().ui.openProjectIds).toContain(DEMO_MAIN_PROJECT_ID);
    expect(state().route).toEqual({ name: 'project', projectId: DEMO_MAIN_PROJECT_ID });
    const demo = demoStatus(state());
    expect(demo.present).toBe(true);
    expect(demo.sentences).toBeGreaterThan(25);
    expect(liveSentences(state().sentences.filter((s) => s.projectId === DEMO_MAIN_PROJECT_ID)).length).toBeGreaterThan(20);
  });

  it('never duplicates the demo when it is added twice', () => {
    state().loadDemo();
    const firstCount = state().sentences.length;
    state().loadDemo();
    expect(state().sentences).toHaveLength(firstCount);
    expect(state().projects).toHaveLength(2);
    expect(state().ui.openProjectIds.filter((id) => id === DEMO_MAIN_PROJECT_ID)).toHaveLength(1);
  });

  it('removes only the demo and keeps the user projects', () => {
    const mine = state().createProject({ name: 'مشروعي' });
    const sentence = state().addSentence(mine, { content: 'جملة بتاعتي' })!;
    state().loadDemo();
    expect(state().projects).toHaveLength(3);

    state().removeDemo();
    expect(state().projects.map((p) => p.id)).toEqual([mine]);
    expect(state().sentences.map((s) => s.id)).toEqual([sentence]);
    expect(state().groups).toHaveLength(0);
    expect(state().snippets).toHaveLength(0);
    expect(state().ui.openProjectIds).not.toContain(DEMO_MAIN_PROJECT_ID);
    expect(state().ui.tabs[DEMO_MAIN_PROJECT_ID]).toBeUndefined();
    expect(state().route).toEqual({ name: 'project', projectId: mine });
    expect(demoStatus(state()).present).toBe(false);
  });

  it('can be brought back after removal', () => {
    state().loadDemo();
    state().removeDemo();
    expect(demoStatus(state()).present).toBe(false);
    state().loadDemo();
    expect(demoStatus(state()).present).toBe(true);
    expect(state().projects).toHaveLength(2);
  });
});
