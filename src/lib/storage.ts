import type {
  AppData,
  ColorKey,
  Sentence,
  SentenceGroup,
  SentenceLink,
  SentenceType,
  Settings,
  Snippet,
} from '../types';
import { isColorKey } from './palette';
import { newId, nowIso } from './id';

export const DATA_VERSION = 4;
export const STORAGE_KEY = 'ideanote-pro:data';

export const defaultSettings: Settings = {
  theme: 'dark',
  fontFamily: 'cairo',
  baseFontSize: 15,
  bilingualLabels: true,
};

export const defaultTypes = (): SentenceType[] => [
  { id: 'type_idea', name: 'فكرة رئيسية', color: 'blue', createdAt: nowIso() },
  { id: 'type_note', name: 'ملاحظة', color: 'yellow', createdAt: nowIso() },
  { id: 'type_question', name: 'سؤال', color: 'purple', createdAt: nowIso() },
  { id: 'type_task', name: 'مهمة', color: 'green', createdAt: nowIso() },
];

export function emptyData(): AppData {
  return {
    version: DATA_VERSION,
    projects: [],
    sentences: [],
    snippets: [],
    categories: [],
    groups: [],
    types: defaultTypes(),
    links: [],
    revisions: [],
    settings: { ...defaultSettings },
    ui: { openProjectIds: [], activeProjectId: null, tabs: {} },
  };
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface Repository {
  load(): { data: AppData; recovered: boolean } | null;
  save(data: AppData): void;
  clear(): void;
}

export function createRepository(storage: StorageLike, key = STORAGE_KEY): Repository {
  return {
    load() {
      let raw: string | null = null;
      try {
        raw = storage.getItem(key);
      } catch {
        return null;
      }
      if (!raw) return null;
      try {
        const parsed = JSON.parse(raw);
        return { data: sanitizeData(parsed), recovered: false };
      } catch {
        try {
          storage.setItem(`${key}:corrupt:${Date.now()}`, raw);
        } catch {
          /* ignore quota errors while backing up */
        }
        return null;
      }
    },
    save(data) {
      storage.setItem(key, JSON.stringify({ ...data, version: DATA_VERSION }));
    },
    clear() {
      storage.removeItem(key);
    },
  };
}

const str = (value: unknown, fallback = ''): string => (typeof value === 'string' ? value : fallback);
const bool = (value: unknown, fallback = false): boolean =>
  typeof value === 'boolean' ? value : fallback;
const num = (value: unknown, fallback = 0): number =>
  typeof value === 'number' && Number.isFinite(value) ? value : fallback;
const nullableStr = (value: unknown): string | null => (typeof value === 'string' ? value : null);
const nullableNum = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) ? value : null;
const color = (value: unknown, fallback: ColorKey = 'blue'): ColorKey =>
  isColorKey(value) ? value : fallback;
const arr = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
const iso = (value: unknown): string => {
  const candidate = str(value);
  if (!candidate) return nowIso();
  const time = new Date(candidate).getTime();
  return Number.isNaN(time) ? nowIso() : new Date(time).toISOString();
};

/** Fills defaults and drops malformed rows so a damaged file can never crash the app. */
export function sanitizeData(raw: unknown): AppData {
  const source = (raw ?? {}) as Record<string, unknown>;
  const projects = arr(source.projects)
    .map((item) => {
      const row = (item ?? {}) as Record<string, unknown>;
      const id = str(row.id);
      if (!id) return null;
      return {
        id,
        name: str(row.name, 'مشروع بدون اسم'),
        description: str(row.description),
        color: color(row.color, 'cyan'),
        icon: str(row.icon, 'folder'),
        createdAt: iso(row.createdAt),
        updatedAt: iso(row.updatedAt),
        deletedAt: row.deletedAt ? iso(row.deletedAt) : null,
        pinned: bool(row.pinned),
        layout: (row.layout === 'free' || row.layout === 'vertical' ? row.layout : 'flow') as 'flow' | 'free' | 'vertical',
      };
    })
    .filter((p): p is NonNullable<typeof p> => p !== null);

  const projectIds = new Set(projects.map((p) => p.id));

  const groups = arr(source.groups)
    .map((item) => {
      const row = (item ?? {}) as Record<string, unknown>;
      const id = str(row.id);
      const projectId = str(row.projectId);
      if (!id || !projectIds.has(projectId)) return null;
      return {
        id,
        projectId,
        name: str(row.name, 'مجموعة'),
        color: color(row.color, 'slate'),
        collapsed: bool(row.collapsed),
        createdAt: iso(row.createdAt),
        updatedAt: iso(row.updatedAt),
      } as SentenceGroup;
    })
    .filter((g): g is SentenceGroup => g !== null);
  const groupIds = new Set(groups.map((g) => g.id));

  const types = arr(source.types)
    .map((item) => {
      const row = (item ?? {}) as Record<string, unknown>;
      const id = str(row.id);
      if (!id) return null;
      return {
        id,
        name: str(row.name, 'نوع'),
        color: color(row.color, 'blue'),
        createdAt: iso(row.createdAt),
      } as SentenceType;
    })
    .filter((t): t is SentenceType => t !== null);
  const typeIds = new Set(types.map((t) => t.id));

  const sentences = arr(source.sentences)
    .map((item) => {
      const row = (item ?? {}) as Record<string, unknown>;
      const id = str(row.id);
      const projectId = str(row.projectId);
      if (!id || !projectIds.has(projectId)) return null;
      const groupId = nullableStr(row.groupId);
      return {
        id,
        projectId,
        content: str(row.content),
        note: str(row.note),
        color: color(row.color, 'blue'),
        colorOverride: row.colorOverride == null ? null : color(row.colorOverride, 'blue'),
        typeId: typeIds.has(str(row.typeId)) ? str(row.typeId) : null,
        groupId: groupId && groupIds.has(groupId) ? groupId : null,
        textColor: nullableStr(row.textColor),
        fontSize: Math.min(48, Math.max(10, num(row.fontSize, 15))),
        bold: bool(row.bold),
        italic: bool(row.italic),
        underline: bool(row.underline),
        strike: bool(row.strike),
        align: row.align === 'left' || row.align === 'center' ? row.align : 'right',
        ownLine: bool(row.ownLine),
        favorite: bool(row.favorite),
        freeX: nullableNum(row.freeX),
        freeY: nullableNum(row.freeY),
        order: num(row.order, 0),
        createdAt: iso(row.createdAt),
        updatedAt: iso(row.updatedAt),
        deletedAt: row.deletedAt ? iso(row.deletedAt) : null,
      } as Sentence;
    })
    .filter((s): s is Sentence => s !== null);

  const categories = arr(source.categories)
    .map((item) => {
      const row = (item ?? {}) as Record<string, unknown>;
      const id = str(row.id);
      if (!id) return null;
      return { id, name: str(row.name, 'تصنيف'), color: color(row.color, 'cyan') };
    })
    .filter((c): c is NonNullable<typeof c> => c !== null);
  const categoryIds = new Set(categories.map((c) => c.id));

  const snippets = arr(source.snippets)
    .map((item) => {
      const row = (item ?? {}) as Record<string, unknown>;
      const id = str(row.id);
      if (!id) return null;
      const categoryId = nullableStr(row.categoryId);
      return {
        id,
        title: str(row.title),
        content: str(row.content),
        color: color(row.color, 'green'),
        categoryId: categoryId && categoryIds.has(categoryId) ? categoryId : null,
        tags: arr(row.tags).map((t) => str(t)).filter((t) => t.length > 0),
        createdAt: iso(row.createdAt),
        updatedAt: iso(row.updatedAt),
        deletedAt: row.deletedAt ? iso(row.deletedAt) : null,
      } as Snippet;
    })
    .filter((s): s is Snippet => s !== null);

  // Arrows between sentences: dropped when either end is missing, so a damaged file can never
  // leave a line pointing at nothing.
  const sentenceIds = new Set(sentences.map((s) => s.id));
  const linkPairs = new Set<string>();
  const links = arr(source.links)
    .map((item) => {
      const row = (item ?? {}) as Record<string, unknown>;
      const id = str(row.id);
      const fromId = str(row.fromId);
      const toId = str(row.toId);
      if (!id || !fromId || !toId || fromId === toId) return null;
      if (!sentenceIds.has(fromId) || !sentenceIds.has(toId)) return null;
      const pair = `${fromId}->${toId}`;
      if (linkPairs.has(pair)) return null;
      linkPairs.add(pair);
      const owner = sentences.find((s) => s.id === fromId);
      const projectId = str(row.projectId) || owner?.projectId || '';
      if (!projectIds.has(projectId)) return null;
      return { id, projectId, fromId, toId, createdAt: iso(row.createdAt) } as SentenceLink;
    })
    .filter((l): l is SentenceLink => l !== null);

  const revisions = arr(source.revisions)
    .map((item) => {
      const row = (item ?? {}) as Record<string, unknown>;
      const id = str(row.id);
      if (!id) return null;
      return {
        id,
        projectId: nullableStr(row.projectId),
        action: str(row.action, 'تعديل'),
        detail: str(row.detail),
        at: iso(row.at),
      };
    })
    .filter((r): r is NonNullable<typeof r> => r !== null)
    .slice(0, 500);

  const settingsRaw = (source.settings ?? {}) as Record<string, unknown>;
  const settings: Settings = {
    theme: settingsRaw.theme === 'light' ? 'light' : 'dark',
    fontFamily:
      settingsRaw.fontFamily === 'tajawal' || settingsRaw.fontFamily === 'readex'
        ? settingsRaw.fontFamily
        : 'cairo',
    baseFontSize: Math.min(22, Math.max(12, num(settingsRaw.baseFontSize, 15))),
    bilingualLabels: bool(settingsRaw.bilingualLabels, true),
  };

  const uiRaw = (source.ui ?? {}) as Record<string, unknown>;
  const tabsRaw = (uiRaw.tabs ?? {}) as Record<string, unknown>;
  const tabs: AppData['ui']['tabs'] = {};
  for (const [projectId, value] of Object.entries(tabsRaw)) {
    if (!projectIds.has(projectId)) continue;
    const row = (value ?? {}) as Record<string, unknown>;
    tabs[projectId] = {
      scrollTop: num(row.scrollTop, 0),
      selection: arr(row.selection).map((s) => str(s)).filter((id) => sentences.some((s) => s.id === id)),
    };
  }
  const openProjectIds = arr(uiRaw.openProjectIds)
    .map((id) => str(id))
    .filter((id) => projectIds.has(id));
  const activeProjectId = projectIds.has(str(uiRaw.activeProjectId))
    ? str(uiRaw.activeProjectId)
    : null;

  return {
    version: DATA_VERSION,
    projects,
    sentences,
    snippets,
    categories,
    groups,
    types: types.length > 0 ? types : defaultTypes(),
    links,
    revisions,
    settings,
    ui: { openProjectIds, activeProjectId, tabs },
  };
}

export function createMemoryStorage(initial: Record<string, string> = {}): StorageLike {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (key) => (map.has(key) ? (map.get(key) as string) : null),
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}
