import { create } from 'zustand';
import type {
  AppData,
  Category,
  ColorKey,
  LayoutMode,
  MergeOptions,
  PanelTab,
  Project,
  Route,
  Sentence,
  SentenceGroup,
  SentenceLink,
  SentenceType,
  Settings,
  Snippet,
  TabState,
} from '../types';
import { DATA_VERSION, emptyData } from '../lib/storage';
import { newId, nowIso } from '../lib/id';
import { DEMO_FREE_PROJECT_ID, DEMO_MAIN_PROJECT_ID, buildDemoData, isDemoId, stripDemo } from '../lib/demo';
import { liveSentences, mergeSentenceText, snippetExcerpt } from '../lib/text';

interface DataSlice {
  projects: Project[];
  sentences: Sentence[];
  snippets: Snippet[];
  categories: Category[];
  groups: SentenceGroup[];
  types: SentenceType[];
  links: SentenceLink[];
}

export type ToastTone = 'ok' | 'error' | 'info';

export interface Toast {
  id: string;
  text: string;
  tone: ToastTone;
}

interface StoreState extends AppData {
  route: Route;
  selection: string[];
  query: string;
  panelOpen: boolean;
  panelTab: PanelTab;
  editingId: string | null;
  toast: Toast | null;
  past: DataSlice[];
  future: DataSlice[];
  dirty: boolean;
  lastSavedAt: string | null;
  dataVersion: number;
  searchOpen: boolean;
  shortcutsOpen: boolean;
  mergeDraft: string[] | null;
  focusMode: boolean;
  /** Hand tool: dragging the editor surface pans it instead of selecting text or tiles. */
  panMode: boolean;
  /** Link tool: click one sentence then another to draw an arrow between them. */
  linkMode: boolean;
  multiTabOthers: number;
  multiTabDismissed: boolean;

  markSaved: () => void;
  showToast: (text: string, tone?: ToastTone) => void;
  dismissToast: () => void;
  setMultiTabOthers: (count: number) => void;
  dismissMultiTabNotice: () => void;
  applyRemoteData: (data: AppData) => void;
  setFocusMode: (on: boolean) => void;
  toggleFocusMode: () => void;
  setPanMode: (on: boolean) => void;
  togglePanMode: () => void;
  setLinkMode: (on: boolean) => void;
  toggleLinkMode: () => void;
  /** Draws an arrow from one sentence to another. Returns the new link id, or null when it exists. */
  addLink: (projectId: string, fromId: string, toId: string) => string | null;
  removeLink: (id: string) => void;
  /** Moves the given sentences one step up or down inside their own group. */
  nudgeSentences: (ids: string[], direction: -1 | 1) => void;

  setRoute: (route: Route) => void;
  setQuery: (query: string) => void;
  setSearchOpen: (open: boolean) => void;
  setShortcutsOpen: (open: boolean) => void;
  setPanel: (open: boolean, tab?: PanelTab) => void;
  setEditing: (id: string | null) => void;
  setTheme: (theme: 'dark' | 'light') => void;
  updateSettings: (patch: Partial<Settings>) => void;

  setSelection: (ids: string[]) => void;
  toggleSelection: (id: string, additive?: boolean) => void;
  selectAll: () => void;
  clearSelection: () => void;
  setMergeDraft: (ids: string[] | null) => void;

  createProject: (input: { name: string; description?: string; color?: ColorKey; icon?: string }) => string;
  updateProject: (id: string, patch: Partial<Project>) => void;
  duplicateProject: (id: string) => string | null;
  trashProject: (id: string) => void;
  restoreProject: (id: string) => void;
  purgeProject: (id: string) => void;
  setProjectLayout: (id: string, layout: LayoutMode) => void;
  toggleProjectPinned: (id: string) => void;

  addSentence: (projectId: string, options?: { content?: string; afterId?: string | null; typeId?: string | null; color?: ColorKey }) => string | null;
  updateSentence: (id: string, patch: Partial<Sentence>) => void;
  deleteSentences: (ids: string[]) => void;
  restoreSentence: (id: string) => void;
  purgeSentence: (id: string) => void;
  duplicateSentences: (ids: string[]) => void;
  /** Copies sentences inside their project: at an index, into a group, or at a free-layout spot. */
  duplicateSentencesAt: (
    ids: string[],
    options?: { index?: number; groupId?: string | null; position?: { x: number; y: number } },
  ) => string[];
  moveSentences: (projectId: string, orderedIds: string[], groupAssignment?: Record<string, string | null>) => void;
  /** Moves or copies sentences into another project, appended after its last sentence. */
  transferSentences: (targetProjectId: string, ids: string[], mode?: 'move' | 'copy') => number;
  addSentences: (projectId: string, contents: string[], afterId?: string | null) => string[];
  mergeInto: (targetId: string, sourceIds: string[]) => void;
  moveBlock: (projectId: string, blockKey: string, targetKey: string) => void;
  setSentencesType: (ids: string[], typeId: string | null) => void;
  setSentencesColorOverride: (ids: string[], color: ColorKey | null) => void;
  toggleSentencesFlag: (ids: string[], flag: 'favorite' | 'bold' | 'italic' | 'underline' | 'strike') => void;
  setSentencesFontSize: (ids: string[], size: number) => void;
  setSentencesAlign: (ids: string[], align: Sentence['align']) => void;
  setSentencesOwnLine: (ids: string[], value: boolean) => void;
  setFreePositions: (projectId: string, positions: Record<string, { x: number; y: number }>) => void;
  splitSentence: (id: string, parts: string[]) => void;

  createGroup: (projectId: string, ids: string[], name?: string, color?: ColorKey) => string | null;
  updateGroup: (id: string, patch: Partial<SentenceGroup>) => void;
  dissolveGroup: (id: string) => void;
  addToGroup: (groupId: string, ids: string[]) => void;
  removeFromGroup: (ids: string[]) => void;
  moveGroup: (groupId: string, direction: -1 | 1) => void;

  createType: (name: string, color: ColorKey) => void;
  updateType: (id: string, patch: Partial<SentenceType>) => void;
  deleteType: (id: string) => void;

  createSnippet: (input: { title: string; content: string; color?: ColorKey; categoryId?: string | null; tags?: string[] }) => string;
  updateSnippet: (id: string, patch: Partial<Snippet>) => void;
  trashSnippet: (id: string) => void;
  restoreSnippet: (id: string) => void;
  purgeSnippet: (id: string) => void;
  insertSnippet: (projectId: string, snippetId: string, afterId?: string | null) => string | null;

  createCategory: (name: string, color?: ColorKey) => void;
  updateCategory: (id: string, patch: Partial<Category>) => void;
  deleteCategory: (id: string) => void;

  saveMergedAsProject: (text: string, name: string) => string;
  saveMergedAsSnippet: (text: string, title: string) => void;

  openProject: (id: string) => void;
  activateTab: (id: string) => void;
  closeTab: (id: string) => void;
  saveTabState: (projectId: string, state: Partial<TabState>) => void;

  undo: () => void;
  redo: () => void;

  replaceAllData: (data: AppData) => void;
  mergeData: (data: AppData) => void;
  resetAll: () => void;
  /** Adds the demo project (or refreshes it if it is already there) and opens its tabs. */
  loadDemo: () => void;
  /** Removes every demo row and closes its tabs. */
  removeDemo: () => void;
}

const HISTORY_LIMIT = 40;
const REVISION_LIMIT = 500;

const pickData = (state: StoreState): DataSlice => ({
  projects: state.projects,
  sentences: state.sentences,
  snippets: state.snippets,
  categories: state.categories,
  groups: state.groups,
  types: state.types,
  links: state.links,
});

export const toAppData = (state: StoreState): AppData => ({
  version: DATA_VERSION,
  ...pickData(state),
  revisions: state.revisions,
  settings: state.settings,
  ui: state.ui,
});

function touchProject(projects: Project[], projectId: string): Project[] {
  return projects.map((p) => (p.id === projectId ? { ...p, updatedAt: nowIso() } : p));
}

function withOrder(sentences: Sentence[], projectId: string, orderedIds: string[]): Sentence[] {
  const orderMap = new Map(orderedIds.map((id, index) => [id, index] as const));
  return sentences.map((s) => {
    if (s.projectId !== projectId || s.deletedAt) return s;
    const order = orderMap.get(s.id);
    return order === undefined || order === s.order ? s : { ...s, order };
  });
}

interface Block {
  groupId: string | null;
  ids: string[];
}

export function blocksOf(sentences: Sentence[]): Block[] {
  const blocks: Block[] = [];
  const seen = new Set<string>();
  for (const sentence of sentences) {
    if (!sentence.groupId) {
      blocks.push({ groupId: null, ids: [sentence.id] });
      continue;
    }
    if (seen.has(sentence.groupId)) continue;
    seen.add(sentence.groupId);
    const members = sentences.filter((s) => s.groupId === sentence.groupId).map((s) => s.id);
    blocks.push({ groupId: sentence.groupId, ids: members });
  }
  return blocks;
}

const createInitialState = (): AppData => {
  if (typeof window !== 'undefined') {
    const injected = (window as unknown as { __IDEANOTE_BOOTSTRAP__?: AppData }).__IDEANOTE_BOOTSTRAP__;
    if (injected) return injected;
  }
  return emptyData();
};

export const useApp = create<StoreState>()((set, get) => {
  const apply = (
    action: string,
    detail: string,
    updater: (data: DataSlice) => Partial<DataSlice>,
    projectId: string | null = null,
  ) => {
    const state = get();
    const current = pickData(state);
    const patch = updater(current);
    if (!patch || Object.keys(patch).length === 0) return;
    set({
      ...patch,
      past: [...state.past, current].slice(-HISTORY_LIMIT),
      future: [],
      revisions: [
        { id: newId('rev'), projectId, action, detail, at: nowIso() },
        ...state.revisions,
      ].slice(0, REVISION_LIMIT),
      dirty: true,
      dataVersion: state.dataVersion + 1,
    });
  };

  const persistTab = (state: StoreState, projectId: string, tab: Partial<TabState>) => {
    const existing = state.ui.tabs[projectId] ?? { scrollTop: 0, selection: [] };
    return {
      ...state.ui,
      tabs: { ...state.ui.tabs, [projectId]: { ...existing, ...tab } },
    };
  };

  return {
    ...createInitialState(),
    route: { name: 'home' },
    selection: [],
    query: '',
    panelOpen: true,
    panelTab: 'merge',
    focusMode: false,
    panMode: false,
    linkMode: false,
    multiTabOthers: 0,
    multiTabDismissed: false,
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

    markSaved: () => set({ dirty: false, lastSavedAt: nowIso() }),
    showToast: (text, tone = 'ok') => set({ toast: { id: newId('toast'), text, tone } }),
    dismissToast: () => set({ toast: null }),
    setFocusMode: (on) => set({ focusMode: on, editingId: on ? null : get().editingId }),
    toggleFocusMode: () => set({ focusMode: !get().focusMode, editingId: null }),
    setPanMode: (on) =>
      set({ panMode: on, editingId: null, linkMode: on ? false : get().linkMode }),
    togglePanMode: () => {
      const on = !get().panMode;
      set({ panMode: on, editingId: null, linkMode: false, selection: on ? [] : get().selection });
      if (on) get().showToast('أداة اليد شغالة — اسحب المساحة للتنقل، وH للخروج منها', 'info');
    },
    setLinkMode: (on) =>
      set({ linkMode: on, panMode: on ? false : get().panMode, editingId: null }),
    toggleLinkMode: () => {
      const on = !get().linkMode;
      set({ linkMode: on, panMode: false, editingId: null });
      if (on) get().showToast('أداة الربط شغالة — دوس على الجملة الأولى وبعدين على الجملة اللي بعدها', 'info');
    },
    addLink: (projectId, fromId, toId) => {
      if (!projectId || !fromId || !toId || fromId === toId) return null;
      const state = get();
      const exists = state.links.some(
        (link) =>
          (link.fromId === fromId && link.toId === toId) ||
          (link.fromId === toId && link.toId === fromId),
      );
      if (exists) {
        get().showToast('السهم ده موجود بالفعل', 'info');
        return null;
      }
      const id = newId('lnk');
      apply('ربط جملتين', 'سهم جديد', (data) => ({
        links: [...data.links, { id, projectId, fromId, toId, createdAt: nowIso() }],
      }), projectId);
      return id;
    },
    removeLink: (id) => {
      const state = get();
      const link = state.links.find((l) => l.id === id);
      if (!link) return;
      apply('حذف سهم', '', (data) => ({ links: data.links.filter((l) => l.id !== id) }), link.projectId);
    },
    nudgeSentences: (ids, direction) => {
      const state = get();
      if (ids.length === 0) return;
      const first = state.sentences.find((s) => ids.includes(s.id) && !s.deletedAt);
      if (!first) return;
      const projectId = first.projectId;
      const live = liveSentences(state.sentences.filter((s) => s.projectId === projectId));
      const order = live.map((s) => s.id);
      const picked = new Set(ids);
      const groupOf = new Map(live.map((s) => [s.id, s.groupId] as const));
      const indexes = direction === -1 ? order.map((_, index) => index) : order.map((_, index) => index).reverse();
      let moved = false;
      for (const index of indexes) {
        const id = order[index];
        if (!picked.has(id)) continue;
        const target = index + direction;
        if (target < 0 || target >= order.length) continue;
        const neighbor = order[target];
        if (picked.has(neighbor)) continue;
        if (groupOf.get(id) !== groupOf.get(neighbor)) continue;
        order[index] = neighbor;
        order[target] = id;
        moved = true;
      }
      if (!moved) return;
      get().moveSentences(projectId, order);
    },
    setMultiTabOthers: (count) => set({ multiTabOthers: count }),
    dismissMultiTabNotice: () => set({ multiTabDismissed: true }),
    applyRemoteData: (data) =>
      set({
        projects: data.projects,
        sentences: data.sentences,
        snippets: data.snippets,
        categories: data.categories,
        groups: data.groups,
        types: data.types,
        links: data.links,
        revisions: data.revisions,
        dirty: true,
      }),

    setRoute: (route) => {
      if (route.name === 'project' && route.projectId) {
        get().openProject(route.projectId);
        return;
      }
      set({ route, selection: [], editingId: null });
    },
    setQuery: (query) => set({ query }),
    setSearchOpen: (open) => set({ searchOpen: open }),
    setShortcutsOpen: (open) => set({ shortcutsOpen: open }),
    setPanel: (open, tab) => set({ panelOpen: open, panelTab: tab ?? get().panelTab }),
    setEditing: (id) => set({ editingId: id }),
    setTheme: (theme) => set({ settings: { ...get().settings, theme }, dataVersion: get().dataVersion + 1 }),
    updateSettings: (patch) =>
      set({ settings: { ...get().settings, ...patch }, dataVersion: get().dataVersion + 1 }),

    setSelection: (ids) => {
      const state = get();
      const projectId = state.ui.activeProjectId;
      set({
        selection: ids,
        ui: projectId ? persistTab(state, projectId, { selection: ids }) : state.ui,
        dataVersion: state.dataVersion + 1,
      });
    },
    toggleSelection: (id, additive = true) => {
      const { selection } = get();
      if (!additive) {
        get().setSelection([id]);
        return;
      }
      get().setSelection(selection.includes(id) ? selection.filter((s) => s !== id) : [...selection, id]);
    },
    selectAll: () => {
      const state = get();
      const projectId = state.ui.activeProjectId;
      if (!projectId) return;
      const ids = liveSentences(state.sentences.filter((s) => s.projectId === projectId)).map((s) => s.id);
      get().setSelection(ids);
    },
    clearSelection: () => get().setSelection([]),
    setMergeDraft: (ids) => set({ mergeDraft: ids }),

    createProject: ({ name, description = '', color = 'cyan', icon = 'folder' }) => {
      const id = newId('prj');
      apply('مشروع جديد', name, (data) => ({
        projects: [
          {
            id,
            name: name.trim() || 'مشروع بدون اسم',
            description,
            color,
            icon,
            layout: 'flow',
            createdAt: nowIso(),
            updatedAt: nowIso(),
            deletedAt: null,
            pinned: false,
          },
          ...data.projects,
        ],
      }));
      const state = get();
      set({
        ui: {
          ...state.ui,
          openProjectIds: [...state.ui.openProjectIds, id],
          activeProjectId: id,
          tabs: { ...state.ui.tabs, [id]: { scrollTop: 0, selection: [] } },
        },
        route: { name: 'project', projectId: id },
        selection: [],
        dataVersion: state.dataVersion + 1,
      });
      return id;
    },
    updateProject: (id, patch) =>
      apply('تعديل مشروع', patch.name ?? '', (data) => ({
        projects: data.projects.map((p) =>
          p.id === id ? { ...p, ...patch, updatedAt: nowIso() } : p,
        ),
      }), id),
    duplicateProject: (id) => {
      const state = get();
      const source = state.projects.find((p) => p.id === id);
      if (!source) return null;
      const newProjectId = newId('prj');
      const groupMap = new Map<string, string>();
      const newGroups = state.groups
        .filter((g) => g.projectId === id)
        .map((g) => {
          const gid = newId('grp');
          groupMap.set(g.id, gid);
          return { ...g, id: gid, projectId: newProjectId };
        });
      const copies = liveSentences(state.sentences.filter((s) => s.projectId === id)).map((s, index) => ({
        ...s,
        id: newId('sen'),
        projectId: newProjectId,
        groupId: s.groupId ? groupMap.get(s.groupId) ?? null : null,
        order: index,
        createdAt: nowIso(),
        updatedAt: nowIso(),
      }));
      const sentenceMap = new Map<string, string>();
      liveSentences(state.sentences.filter((s) => s.projectId === id)).forEach((s, index) => {
        const copy = copies[index];
        if (copy) sentenceMap.set(s.id, copy.id);
      });
      apply('نسخة مشروع', source.name, (data) => ({
        projects: [
          {
            ...source,
            id: newProjectId,
            name: `${source.name} — نسخة`,
            createdAt: nowIso(),
            updatedAt: nowIso(),
            deletedAt: null,
          },
          ...data.projects,
        ],
        sentences: [...data.sentences, ...copies],
        groups: [...data.groups, ...newGroups],
        links: [
          ...data.links,
          ...state.links
            .filter((link) => link.projectId === id)
            .map((link) => {
              const from = sentenceMap.get(link.fromId);
              const to = sentenceMap.get(link.toId);
              if (!from || !to) return null;
              return { ...link, id: newId('lnk'), projectId: newProjectId, fromId: from, toId: to };
            })
            .filter((link): link is SentenceLink => link !== null),
        ],
      }), newProjectId);
      get().openProject(newProjectId);
      return newProjectId;
    },
    trashProject: (id) => {
      apply('حذف مشروع', '', (data) => ({
        projects: data.projects.map((p) => (p.id === id ? { ...p, deletedAt: nowIso() } : p)),
      }), id);
      get().closeTab(id);
    },
    restoreProject: (id) =>
      apply('استعادة مشروع', '', (data) => ({
        projects: data.projects.map((p) => (p.id === id ? { ...p, deletedAt: null } : p)),
      }), id),
    purgeProject: (id) =>
      apply('حذف نهائي', '', (data) => ({
        projects: data.projects.filter((p) => p.id !== id),
        sentences: data.sentences.filter((s) => s.projectId !== id),
        groups: data.groups.filter((g) => g.projectId !== id),
        links: data.links.filter((l) => l.projectId !== id),
      }), id),
    setProjectLayout: (id, layout) =>
      apply('تغيير العرض', layout, (data) => ({
        projects: data.projects.map((p) => (p.id === id ? { ...p, layout, updatedAt: nowIso() } : p)),
      }), id),
    toggleProjectPinned: (id) =>
      apply('تثبيت مشروع', '', (data) => ({
        projects: data.projects.map((p) => (p.id === id ? { ...p, pinned: !p.pinned } : p)),
      }), id),

    addSentence: (projectId, options = {}) => {
      const project = get().projects.find((p) => p.id === projectId);
      if (!project) return null;
      const id = newId('sen');
      const state = get();
      const live = liveSentences(state.sentences.filter((s) => s.projectId === projectId));
      const anchor = options.afterId ? live.find((s) => s.id === options.afterId) : live[live.length - 1];
      const insertAt = options.afterId && anchor ? live.findIndex((s) => s.id === anchor.id) + 1 : live.length;
      const ordered = [...live.slice(0, insertAt).map((s) => s.id), id, ...live.slice(insertAt).map((s) => s.id)];
      const sentence: Sentence = {
        id,
        projectId,
        content: options.content ?? '',
        note: '',
        color: options.color ?? anchor?.color ?? 'blue',
        colorOverride: options.color ?? null,
        typeId: options.typeId ?? anchor?.typeId ?? null,
        groupId: anchor?.groupId ?? null,
        textColor: null,
        fontSize: anchor?.fontSize ?? get().settings.baseFontSize,
        bold: false,
        italic: false,
        underline: false,
        strike: false,
        align: 'right',
        ownLine: false,
        favorite: false,
        freeX: anchor && anchor.freeX !== null && anchor.freeY !== null ? anchor.freeX : null,
        freeY: anchor && anchor.freeX !== null && anchor.freeY !== null ? anchor.freeY + 64 : null,
        order: insertAt,
        createdAt: nowIso(),
        updatedAt: nowIso(),
        deletedAt: null,
      };
      apply('إضافة جملة', snippetExcerpt(sentence.content, 40), (data) => ({
        sentences: withOrder([...data.sentences, sentence], projectId, ordered),
        projects: touchProject(data.projects, projectId),
      }), projectId);
      return id;
    },
    updateSentence: (id, patch) => {
      const sentence = get().sentences.find((s) => s.id === id);
      if (!sentence) return;
      apply('تعديل جملة', snippetExcerpt(patch.content ?? sentence.content, 40), (data) => ({
        sentences: data.sentences.map((s) =>
          s.id === id ? { ...s, ...patch, updatedAt: nowIso() } : s,
        ),
        projects: touchProject(data.projects, sentence.projectId),
      }), sentence.projectId);
    },
    deleteSentences: (ids) => {
      if (ids.length === 0) return;
      const state = get();
      const projectId = state.sentences.find((s) => ids.includes(s.id))?.projectId ?? null;
      apply('حذف جمل', `${ids.length}`, (data) => ({
        sentences: data.sentences.map((s) => (ids.includes(s.id) ? { ...s, deletedAt: nowIso() } : s)),
        // An arrow with a missing end is meaningless, so the sentence takes its arrows with it.
        links: data.links.filter((link) => !ids.includes(link.fromId) && !ids.includes(link.toId)),
        projects: projectId ? touchProject(data.projects, projectId) : data.projects,
      }), projectId);
      get().setSelection(state.selection.filter((s) => !ids.includes(s)));
    },
    restoreSentence: (id) =>
      apply('استعادة جملة', '', (data) => ({
        sentences: data.sentences.map((s) => (s.id === id ? { ...s, deletedAt: null } : s)),
      }), null),
    purgeSentence: (id) =>
      apply('حذف نهائي', '', (data) => ({
        sentences: data.sentences.filter((s) => s.id !== id),
        links: data.links.filter((link) => link.fromId !== id && link.toId !== id),
      }), null),
    duplicateSentences: (ids) => {
      if (ids.length === 0) return;
      const state = get();
      const projectId = state.sentences.find((s) => ids.includes(s.id))?.projectId;
      if (!projectId) return;
      const live = liveSentences(state.sentences.filter((s) => s.projectId === projectId));
      const selected = live.filter((s) => ids.includes(s.id));
      const lastIndex = Math.max(...selected.map((s) => live.findIndex((x) => x.id === s.id)));
      const copies = selected.map((s) => ({
        ...s,
        id: newId('sen'),
        createdAt: nowIso(),
        updatedAt: nowIso(),
      }));
      const ordered = [
        ...live.slice(0, lastIndex + 1).map((s) => s.id),
        ...copies.map((c) => c.id),
        ...live.slice(lastIndex + 1).map((s) => s.id),
      ];
      apply('تكرار جمل', `${ids.length}`, (data) => ({
        sentences: withOrder([...data.sentences, ...copies], projectId, ordered),
        projects: touchProject(data.projects, projectId),
      }), projectId);
      get().setSelection(copies.map((c) => c.id));
    },
    duplicateSentencesAt: (ids, options = {}) => {
      const state = get();
      const sources = liveSentences(state.sentences.filter((s) => ids.includes(s.id) && !s.deletedAt));
      if (sources.length === 0) return [];
      const projectId = sources[0].projectId;
      const live = liveSentences(state.sentences.filter((s) => s.projectId === projectId));
      const copies: Sentence[] = sources.map((source, offset) => ({
        ...source,
        id: newId('sen'),
        groupId: options.groupId === undefined ? source.groupId : options.groupId,
        freeX: options.position ? options.position.x + offset * 18 : source.freeX,
        freeY: options.position ? options.position.y + offset * 18 : source.freeY,
        createdAt: nowIso(),
        updatedAt: nowIso(),
      }));
      const at = options.index === undefined ? live.length : Math.min(Math.max(0, options.index), live.length);
      const ordered = [
        ...live.slice(0, at).map((s) => s.id),
        ...copies.map((c) => c.id),
        ...live.slice(at).map((s) => s.id),
      ];
      apply('نسخ جمل', `${copies.length}`, (data) => ({
        sentences: withOrder([...data.sentences, ...copies], projectId, ordered),
        projects: touchProject(data.projects, projectId),
      }), projectId);
      return copies.map((c) => c.id);
    },
    moveSentences: (projectId, orderedIds, groupAssignment) => {
      const orderMap = new Map(orderedIds.map((id, index) => [id, index] as const));
      apply('ترتيب الجمل', '', (data) => ({
        sentences: data.sentences.map((s) => {
          if (s.projectId !== projectId || s.deletedAt) return s;
          const nextOrder = orderMap.get(s.id);
          const nextGroup = groupAssignment && s.id in groupAssignment ? groupAssignment[s.id] : s.groupId;
          if ((nextOrder === undefined || nextOrder === s.order) && nextGroup === s.groupId) return s;
          return {
            ...s,
            order: nextOrder === undefined ? s.order : nextOrder,
            groupId: nextGroup,
            updatedAt: nowIso(),
          };
        }),
        projects: touchProject(data.projects, projectId),
      }), projectId);
    },
    transferSentences: (targetProjectId, ids, mode = 'move') => {
      const state = get();
      const target = state.projects.find((p) => p.id === targetProjectId && !p.deletedAt);
      if (!target || ids.length === 0) return 0;
      const picked = liveSentences(
        state.sentences.filter((s) => ids.includes(s.id) && s.projectId !== targetProjectId),
      );
      if (picked.length === 0) return 0;
      const start = liveSentences(state.sentences.filter((s) => s.projectId === targetProjectId)).length;
      const copying = mode === 'copy';
      const transferred: Sentence[] = picked.map((s, offset) => ({
        ...s,
        id: copying ? newId('sen') : s.id,
        projectId: targetProjectId,
        groupId: null,
        freeX: null,
        freeY: null,
        order: start + offset,
        updatedAt: nowIso(),
      }));
      const byId = new Map(transferred.map((s) => [s.id, s] as const));
      const sourceProjects = Array.from(new Set(picked.map((s) => s.projectId)));
      const movedIds = new Set(picked.map((s) => s.id));
      apply(
        copying ? 'نسخ جمل لمشروع' : 'نقل جمل لمشروع',
        `${transferred.length} → ${target.name}`,
        (data) => ({
          sentences: copying
            ? [...data.sentences, ...transferred]
            : data.sentences.map((s) => byId.get(s.id) ?? s),
          // An arrow cannot cross into another project: a moved sentence loses its arrows.
          links: copying ? data.links : data.links.filter((l) => !movedIds.has(l.fromId) && !movedIds.has(l.toId)),
          projects: sourceProjects.reduce((acc, id) => touchProject(acc, id), touchProject(data.projects, targetProjectId)),
        }),
        targetProjectId,
      );
      get().setSelection([]);
      return transferred.length;
    },
    addSentences: (projectId, contents, afterId) => {
      const project = get().projects.find((p) => p.id === projectId);
      const cleaned = contents.map((c) => c.trim()).filter((c) => c.length > 0);
      if (!project || cleaned.length === 0) return [];
      const state = get();
      const live = liveSentences(state.sentences.filter((s) => s.projectId === projectId));
      const anchor = afterId ? live.find((s) => s.id === afterId) : live[live.length - 1];
      const insertAt = afterId && anchor ? live.findIndex((s) => s.id === anchor.id) + 1 : live.length;
      const created: Sentence[] = cleaned.map((content, offset) => ({
        id: newId('sen'),
        projectId,
        content,
        note: '',
        color: anchor?.color ?? 'blue',
        colorOverride: null,
        typeId: anchor?.typeId ?? null,
        groupId: anchor?.groupId ?? null,
        textColor: null,
        fontSize: anchor?.fontSize ?? get().settings.baseFontSize,
        bold: false,
        italic: false,
        underline: false,
        strike: false,
        align: 'right',
        ownLine: false,
        favorite: false,
        freeX: null,
        freeY: null,
        order: insertAt + offset,
        createdAt: nowIso(),
        updatedAt: nowIso(),
        deletedAt: null,
      }));
      const ordered = [
        ...live.slice(0, insertAt).map((s) => s.id),
        ...created.map((c) => c.id),
        ...live.slice(insertAt).map((s) => s.id),
      ];
      apply('لصق جمل', `${created.length} جمل`, (data) => ({
        sentences: withOrder([...data.sentences, ...created], projectId, ordered),
        projects: touchProject(data.projects, projectId),
      }), projectId);
      return created.map((c) => c.id);
    },
    mergeInto: (targetId, sourceIds) => {
      const state = get();
      const target = state.sentences.find((s) => s.id === targetId);
      if (!target || target.deletedAt) return;
      const sources = liveSentences(
        state.sentences.filter((s) => sourceIds.includes(s.id) && s.id !== targetId && !s.deletedAt),
      );
      if (sources.length === 0) return;
      const merged = [target.content, ...sources.map((s) => s.content)]
        .map((text) => text.trim())
        .filter(Boolean)
        .join(' ');
      const removed = new Set(sources.map((s) => s.id));
      const remaining = liveSentences(state.sentences.filter((s) => s.projectId === target.projectId))
        .filter((s) => !removed.has(s.id))
        .map((s) => s.id);
      apply('دمج الجمل', snippetExcerpt(merged, 40), (data) => ({
        sentences: withOrder(
          data.sentences.map((s) => {
            if (s.id === targetId) return { ...s, content: merged, updatedAt: nowIso() };
            if (removed.has(s.id)) return { ...s, deletedAt: nowIso(), updatedAt: nowIso() };
            return s;
          }),
          target.projectId,
          remaining,
        ),
        projects: touchProject(data.projects, target.projectId),
      }), target.projectId);
    },
    moveBlock: (projectId, blockKey, targetKey) => {
      const state = get();
      const live = liveSentences(state.sentences.filter((s) => s.projectId === projectId));
      const blocks = blocksOf(live).map((block) => ({
        key: block.groupId ?? block.ids[0],
        ids: block.ids,
      }));
      const from = blocks.findIndex((block) => block.key === blockKey);
      const to = blocks.findIndex((block) => block.key === targetKey);
      if (from < 0 || to < 0 || from === to) return;
      const next = [...blocks];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      const ordered = next.flatMap((block) => block.ids);
      apply('ترتيب الكتل', '', (data) => ({
        sentences: withOrder(data.sentences, projectId, ordered),
        projects: touchProject(data.projects, projectId),
      }), projectId);
    },
    setSentencesType: (ids, typeId) => {
      const state = get();
      const projectId = state.sentences.find((s) => ids.includes(s.id))?.projectId ?? null;
      apply('نوع الجمل', typeId ?? 'بدون نوع', (data) => ({
        sentences: data.sentences.map((s) =>
          ids.includes(s.id) ? { ...s, typeId, updatedAt: nowIso() } : s,
        ),
      }), projectId);
    },
    setSentencesColorOverride: (ids, color) => {
      const state = get();
      const projectId = state.sentences.find((s) => ids.includes(s.id))?.projectId ?? null;
      apply('لون الجمل', color ?? 'لون النوع', (data) => ({
        sentences: data.sentences.map((s) =>
          ids.includes(s.id)
            ? { ...s, colorOverride: color, color: color ?? s.color, updatedAt: nowIso() }
            : s,
        ),
      }), projectId);
    },
    toggleSentencesFlag: (ids, flag) => {
      const state = get();
      const projectId = state.sentences.find((s) => ids.includes(s.id))?.projectId ?? null;
      const first = state.sentences.find((s) => s.id === ids[0]);
      const nextValue = first ? !first[flag] : true;
      apply('تنسيق الجمل', flag, (data) => ({
        sentences: data.sentences.map((s) =>
          ids.includes(s.id) ? { ...s, [flag]: nextValue, updatedAt: nowIso() } : s,
        ),
      }), projectId);
    },
    setSentencesFontSize: (ids, size) => {
      const state = get();
      const projectId = state.sentences.find((s) => ids.includes(s.id))?.projectId ?? null;
      apply('حجم الخط', `${size}`, (data) => ({
        sentences: data.sentences.map((s) =>
          ids.includes(s.id) ? { ...s, fontSize: size, updatedAt: nowIso() } : s,
        ),
      }), projectId);
    },
    setSentencesAlign: (ids, align) => {
      const state = get();
      const projectId = state.sentences.find((s) => ids.includes(s.id))?.projectId ?? null;
      apply('محاذاة', align, (data) => ({
        sentences: data.sentences.map((s) =>
          ids.includes(s.id) ? { ...s, align, updatedAt: nowIso() } : s,
        ),
      }), projectId);
    },
    setSentencesOwnLine: (ids, value) => {
      const state = get();
      const projectId = state.sentences.find((s) => ids.includes(s.id))?.projectId ?? null;
      apply(value ? 'سطر مستقل' : 'إلغاء السطر المستقل', value ? 'سطر لوحدها' : 'مع الجمل', (data) => ({
        sentences: data.sentences.map((s) =>
          ids.includes(s.id) ? { ...s, ownLine: value, updatedAt: nowIso() } : s,
        ),
      }), projectId);
    },
    setFreePositions: (projectId, positions) =>
      apply('تحريك الجمل', '', (data) => ({
        sentences: data.sentences.map((s) => {
          const pos = positions[s.id];
          if (!pos) return s;
          return { ...s, freeX: pos.x, freeY: pos.y, updatedAt: nowIso() };
        }),
        projects: touchProject(data.projects, projectId),
      }), projectId),
    splitSentence: (id, parts) => {
      const state = get();
      const source = state.sentences.find((s) => s.id === id);
      if (!source || parts.length === 0) return;
      const projectId = source.projectId;
      const live = liveSentences(state.sentences.filter((s) => s.projectId === projectId));
      const index = live.findIndex((s) => s.id === id);
      const created: Sentence[] = parts.slice(1).map((content, offset) => ({
        ...source,
        id: newId('sen'),
        content,
        note: '',
        freeX: source.freeX !== null ? source.freeX : null,
        freeY: source.freeY !== null ? source.freeY + (offset + 1) * 64 : null,
        createdAt: nowIso(),
        updatedAt: nowIso(),
      }));
      const ordered = [
        ...live.slice(0, index).map((s) => s.id),
        id,
        ...created.map((c) => c.id),
        ...live.slice(index + 1).map((s) => s.id),
      ];
      apply('فصل جملة', `${parts.length} أجزاء`, (data) => ({
        sentences: withOrder(
          data.sentences.map((s) => (s.id === id ? { ...s, content: parts[0], updatedAt: nowIso() } : s)).concat(created),
          projectId,
          ordered,
        ),
        projects: touchProject(data.projects, projectId),
      }), projectId);
    },

    createGroup: (projectId, ids, name = 'مجموعة جديدة', color = 'slate') => {
      const state = get();
      const live = liveSentences(state.sentences.filter((s) => s.projectId === projectId));
      const selected = live.filter((s) => ids.includes(s.id));
      if (selected.length === 0) return null;
      const groupId = newId('grp');
      const firstIndex = live.findIndex((s) => ids.includes(s.id));
      const rest = live.filter((s) => !ids.includes(s.id));
      const merged = [...rest.slice(0, firstIndex), ...selected, ...rest.slice(firstIndex)];
      const ordered = merged.map((s) => s.id);
      apply('إنشاء مجموعة', name, (data) => ({
        groups: [
          ...data.groups,
          {
            id: groupId,
            projectId,
            name,
            color,
            collapsed: false,
            createdAt: nowIso(),
            updatedAt: nowIso(),
          },
        ],
        sentences: withOrder(
          data.sentences.map((s) =>
            ids.includes(s.id) ? { ...s, groupId, updatedAt: nowIso() } : s,
          ),
          projectId,
          ordered,
        ),
        projects: touchProject(data.projects, projectId),
      }), projectId);
      return groupId;
    },
    updateGroup: (id, patch) =>
      apply('تعديل مجموعة', patch.name ?? '', (data) => ({
        groups: data.groups.map((g) => (g.id === id ? { ...g, ...patch, updatedAt: nowIso() } : g)),
      }), get().groups.find((g) => g.id === id)?.projectId ?? null),
    dissolveGroup: (id) => {
      const group = get().groups.find((g) => g.id === id);
      apply('حل مجموعة', group?.name ?? '', (data) => ({
        groups: data.groups.filter((g) => g.id !== id),
        sentences: data.sentences.map((s) => (s.groupId === id ? { ...s, groupId: null } : s)),
      }), group?.projectId ?? null);
    },
    addToGroup: (groupId, ids) => {
      const group = get().groups.find((g) => g.id === groupId);
      if (!group) return;
      const state = get();
      const live = liveSentences(state.sentences.filter((s) => s.projectId === group.projectId));
      const members = live.filter((s) => s.groupId === groupId).map((s) => s.id);
      const moving = live.filter((s) => ids.includes(s.id) && s.groupId !== groupId).map((s) => s.id);
      const remaining = live.filter((s) => !moving.includes(s.id)).map((s) => s.id);
      const insertAt = Math.max(...members.map((id) => remaining.indexOf(id))) + 1;
      const ordered = [...remaining.slice(0, insertAt), ...moving, ...remaining.slice(insertAt)];
      apply('إضافة للمجموعة', group.name, (data) => ({
        sentences: withOrder(
          data.sentences.map((s) => (ids.includes(s.id) ? { ...s, groupId, updatedAt: nowIso() } : s)),
          group.projectId,
          ordered,
        ),
      }), group.projectId);
    },
    removeFromGroup: (ids) =>
      apply('إخراج من المجموعة', `${ids.length}`, (data) => ({
        sentences: data.sentences.map((s) =>
          ids.includes(s.id) ? { ...s, groupId: null, updatedAt: nowIso() } : s,
        ),
      }), get().sentences.find((s) => ids.includes(s.id))?.projectId ?? null),
    moveGroup: (groupId, direction) => {
      const group = get().groups.find((g) => g.id === groupId);
      if (!group) return;
      const state = get();
      const live = liveSentences(state.sentences.filter((s) => s.projectId === group.projectId));
      const blocks = blocksOf(live);
      const index = blocks.findIndex((b) => b.groupId === groupId);
      const target = index + direction;
      if (index < 0 || target < 0 || target >= blocks.length) return;
      const swapped = [...blocks];
      [swapped[index], swapped[target]] = [swapped[target], swapped[index]];
      const ordered = swapped.flatMap((b) => b.ids);
      apply('ترتيب مجموعة', group.name, (data) => ({
        sentences: withOrder(data.sentences, group.projectId, ordered),
      }), group.projectId);
    },

    createType: (name, color) =>
      apply('نوع جملة جديد', name, (data) => ({
        types: [...data.types, { id: newId('typ'), name, color, createdAt: nowIso() }],
      })),
    updateType: (id, patch) =>
      apply('تعديل نوع', patch.name ?? '', (data) => ({
        types: data.types.map((t) => (t.id === id ? { ...t, ...patch } : t)),
      })),
    deleteType: (id) =>
      apply('حذف نوع', '', (data) => {
        const type = data.types.find((t) => t.id === id);
        return {
          types: data.types.filter((t) => t.id !== id),
          sentences: data.sentences.map((s) =>
            s.typeId === id
              ? { ...s, typeId: null, color: s.colorOverride ?? type?.color ?? s.color, colorOverride: null }
              : s,
          ),
        };
      }),

    createSnippet: ({ title, content, color = 'green', categoryId = null, tags = [] }) => {
      const id = newId('snp');
      apply('مقتطف جديد', title, (data) => ({
        snippets: [
          { id, title, content, color, categoryId, tags, createdAt: nowIso(), updatedAt: nowIso(), deletedAt: null },
          ...data.snippets,
        ],
      }));
      return id;
    },
    updateSnippet: (id, patch) =>
      apply('تعديل مقتطف', patch.title ?? '', (data) => ({
        snippets: data.snippets.map((s) => (s.id === id ? { ...s, ...patch, updatedAt: nowIso() } : s)),
      })),
    trashSnippet: (id) =>
      apply('حذف مقتطف', '', (data) => ({
        snippets: data.snippets.map((s) => (s.id === id ? { ...s, deletedAt: nowIso() } : s)),
      })),
    restoreSnippet: (id) =>
      apply('استعادة مقتطف', '', (data) => ({
        snippets: data.snippets.map((s) => (s.id === id ? { ...s, deletedAt: null } : s)),
      })),
    purgeSnippet: (id) =>
      apply('حذف نهائي', '', (data) => ({ snippets: data.snippets.filter((s) => s.id !== id) })),
    insertSnippet: (projectId, snippetId, afterId) => {
      const snippet = get().snippets.find((s) => s.id === snippetId);
      if (!snippet) return null;
      const id = get().addSentence(projectId, {
        content: snippet.content,
        afterId: afterId ?? null,
        color: snippet.color,
      });
      if (id) get().showToast('تم إدراج المقتطف — النسخة الأصلية باقية في المكتبة', 'ok');
      return id;
    },

    createCategory: (name, color = 'cyan') =>
      apply('تصنيف جديد', name, (data) => ({
        categories: [...data.categories, { id: newId('cat'), name, color }],
      })),
    updateCategory: (id, patch) =>
      apply('تعديل تصنيف', patch.name ?? '', (data) => ({
        categories: data.categories.map((c) => (c.id === id ? { ...c, ...patch } : c)),
      })),
    deleteCategory: (id) =>
      apply('حذف تصنيف', '', (data) => ({
        categories: data.categories.filter((c) => c.id !== id),
        snippets: data.snippets.map((s) => (s.categoryId === id ? { ...s, categoryId: null } : s)),
      })),

    saveMergedAsProject: (text, name) => {
      const id = get().createProject({ name, color: 'purple', icon: 'book-open' });
      get().addSentence(id, { content: text, color: 'purple' });
      return id;
    },
    saveMergedAsSnippet: (text, title) => {
      get().createSnippet({ title, content: text, color: 'purple' });
    },

    openProject: (id) => {
      const state = get();
      const project = state.projects.find((p) => p.id === id);
      if (!project || project.deletedAt) return;
      const activeId = state.ui.activeProjectId;
      const ui = { ...state.ui };
      if (activeId && activeId !== id) {
        ui.tabs = {
          ...ui.tabs,
          [activeId]: { ...(ui.tabs[activeId] ?? { scrollTop: 0 }), selection: state.selection },
        };
      }
      if (!ui.openProjectIds.includes(id)) ui.openProjectIds = [...ui.openProjectIds, id];
      ui.activeProjectId = id;
      const tab = ui.tabs[id] ?? { scrollTop: 0, selection: [] };
      const validSelection = tab.selection.filter((sid) =>
        state.sentences.some((s) => s.id === sid && !s.deletedAt),
      );
      set({
        ui,
        route: { name: 'project', projectId: id },
        selection: validSelection,
        editingId: null,
        dataVersion: state.dataVersion + 1,
      });
    },
    activateTab: (id) => get().openProject(id),
    closeTab: (id) => {
      const state = get();
      const openProjectIds = state.ui.openProjectIds.filter((pid) => pid !== id);
      const tabs = { ...state.ui.tabs };
      delete tabs[id];
      let activeProjectId = state.ui.activeProjectId;
      if (activeProjectId === id) {
        activeProjectId = openProjectIds[openProjectIds.length - 1] ?? null;
      }
      const route: Route = activeProjectId
        ? { name: 'project', projectId: activeProjectId }
        : { name: 'home' };
      set({
        ui: { openProjectIds, activeProjectId, tabs },
        route,
        selection: activeProjectId ? tabs[activeProjectId]?.selection ?? [] : [],
        editingId: null,
        dataVersion: state.dataVersion + 1,
      });
    },
    saveTabState: (projectId, tab) => {
      const state = get();
      set({ ui: persistTab(state, projectId, tab), dataVersion: state.dataVersion + 1 });
    },

    undo: () => {
      const state = get();
      const previous = state.past[state.past.length - 1];
      if (!previous) return;
      set({
        ...previous,
        past: state.past.slice(0, -1),
        future: [pickData(state), ...state.future].slice(0, HISTORY_LIMIT),
        dirty: true,
        dataVersion: state.dataVersion + 1,
      });
    },
    redo: () => {
      const state = get();
      const next = state.future[0];
      if (!next) return;
      set({
        ...next,
        past: [...state.past, pickData(state)].slice(-HISTORY_LIMIT),
        future: state.future.slice(1),
        dirty: true,
        dataVersion: state.dataVersion + 1,
      });
    },

    replaceAllData: (data) => {
      const state = get();
      set({
        ...pickData({ ...state, ...data } as StoreState),
        settings: data.settings,
        ui: data.ui,
        revisions: data.revisions,
        past: [...state.past, pickData(state)].slice(-HISTORY_LIMIT),
        future: [],
        dirty: true,
        dataVersion: state.dataVersion + 1,
      });
    },
    mergeData: (data) => {
      apply('استيراد بيانات', `${data.projects.length} مشروع`, (current) => {
        const projectIdMap = new Map<string, string>();
        const projects = data.projects.map((p) => {
          const id = newId('prj');
          projectIdMap.set(p.id, id);
          return { ...p, id };
        });
        const groupIdMap = new Map<string, string>();
        const groups = data.groups.map((g) => {
          const id = newId('grp');
          groupIdMap.set(g.id, id);
          return { ...g, id, projectId: projectIdMap.get(g.projectId) ?? g.projectId };
        });
        const sentenceIdMap = new Map<string, string>();
        const sentences = data.sentences.map((s) => {
          const id = newId('sen');
          sentenceIdMap.set(s.id, id);
          return {
            ...s,
            id,
            projectId: projectIdMap.get(s.projectId) ?? s.projectId,
            groupId: s.groupId ? groupIdMap.get(s.groupId) ?? null : null,
          };
        });
        const links = data.links
          .map((link) => {
            const fromId = sentenceIdMap.get(link.fromId);
            const toId = sentenceIdMap.get(link.toId);
            const projectId = projectIdMap.get(link.projectId);
            if (!fromId || !toId || !projectId) return null;
            return { ...link, id: newId('lnk'), projectId, fromId, toId };
          })
          .filter((link): link is SentenceLink => link !== null);
        const snippetIdMap = new Map<string, string>();
        const snippets = data.snippets.map((s) => {
          const id = newId('snp');
          snippetIdMap.set(s.id, id);
          return { ...s, id };
        });
        return {
          projects: [...current.projects, ...projects],
          groups: [...current.groups, ...groups],
          sentences: [...current.sentences, ...sentences],
          snippets: [...current.snippets, ...snippets],
          links: [...current.links, ...links],
        };
      });
    },
    loadDemo: () => {
      const demo = buildDemoData();
      apply('المشروع التجريبي', 'إضافة المثال الكامل', (data) => {
        const base = stripDemo(data);
        return {
          projects: [...demo.projects, ...base.projects],
          sentences: [...base.sentences, ...demo.sentences],
          groups: [...base.groups, ...demo.groups],
          links: [...base.links, ...demo.links],
          snippets: [...demo.snippets, ...base.snippets],
          categories: [...base.categories, ...demo.categories],
          types: [...base.types, ...demo.types],
        };
      });
      const state = get();
      set({
        ui: {
          openProjectIds: [
            ...state.ui.openProjectIds.filter((id) => !isDemoId(id)),
            DEMO_MAIN_PROJECT_ID,
            DEMO_FREE_PROJECT_ID,
          ],
          activeProjectId: DEMO_MAIN_PROJECT_ID,
          tabs: {
            ...state.ui.tabs,
            [DEMO_MAIN_PROJECT_ID]: { scrollTop: 0, selection: [] },
            [DEMO_FREE_PROJECT_ID]: { scrollTop: 0, selection: [] },
          },
        },
        route: { name: 'project', projectId: DEMO_MAIN_PROJECT_ID },
        selection: [],
        editingId: null,
        dataVersion: state.dataVersion + 1,
      });
      get().showToast('المشروع التجريبي جاهز — بيتحذف من الإعدادات في أي وقت', 'ok');
    },
    removeDemo: () => {
      apply('حذف المشروع التجريبي', '', (data) => stripDemo(data));
      const state = get();
      const openProjectIds = state.ui.openProjectIds.filter((id) => !isDemoId(id));
      const tabs = { ...state.ui.tabs };
      for (const id of Object.keys(tabs)) {
        if (isDemoId(id)) delete tabs[id];
      }
      const activeProjectId = openProjectIds[openProjectIds.length - 1] ?? null;
      set({
        ui: { openProjectIds, activeProjectId, tabs },
        route: activeProjectId ? { name: 'project', projectId: activeProjectId } : { name: 'home' },
        selection: activeProjectId ? tabs[activeProjectId]?.selection ?? [] : [],
        editingId: null,
        dataVersion: state.dataVersion + 1,
      });
      get().showToast('اتحذف المشروع التجريبي — تقدر ترجّعه من الإعدادات', 'ok');
    },

    resetAll: () => {
      const state = get();
      const fresh = emptyData();
      set({
        ...fresh,
        route: { name: 'home' },
        selection: [],
        editingId: null,
        past: [...state.past, pickData(state)].slice(-HISTORY_LIMIT),
        future: [],
        dirty: true,
        dataVersion: state.dataVersion + 1,
      });
    },
  };
});
